import csv
import io
import json
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.reports_exports.models import DataExportJob, DataExportSchedule
from app.reports_exports.schemas import (
    CreateExportJobRequest,
    DataExportJobResponse,
    CreateScheduleRequest,
    DataExportScheduleResponse,
)

# Allowed datasets for export
ALLOWED_DATASETS = {
    "students": "SELECT * FROM public.students",
    "final_results": "SELECT * FROM public.final_results",
    "ratings": "SELECT * FROM public.ratings",
    "attendance": "SELECT * FROM public.lesson_attendance",
    "contracts": "SELECT * FROM public.contracts",
    "faculties": "SELECT * FROM public.faculties",
    "departments": "SELECT * FROM public.departments",
    "groups": "SELECT * FROM public.groups",
}


def next_run_for(frequency: str) -> datetime:
    d = datetime.utcnow()
    if frequency == "daily":
        return d + timedelta(days=1)
    elif frequency == "weekly":
        return d + timedelta(days=7)
    elif frequency == "monthly":
        return d + timedelta(days=30)
    return d + timedelta(days=1)


class ReportsExportService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_export_job(
        self,
        caller_id: UUID,
        data: CreateExportJobRequest,
    ) -> DataExportJobResponse:
        now = datetime.utcnow()
        job = DataExportJob(
            dataset_keys=data.dataset_keys,
            mode="manual",
            format=data.format,
            filters=data.filters,
            status="pending",
            requested_by=caller_id,
            created_at=now,
        )
        self.session.add(job)
        await self.session.commit()
        await self.session.refresh(job)

        # Execute export inline or synchronously for small datasets
        total_rows = 0
        total_bytes = 0
        combined_data: Dict[str, Any] = {}

        for dataset in data.dataset_keys:
            if dataset in ALLOWED_DATASETS:
                sql = ALLOWED_DATASETS[dataset]
                res = await self.session.execute(text(f"{sql} LIMIT 5000"))
                rows = [dict(r) for r in res.mappings().all()]
                total_rows += len(rows)
                combined_data[dataset] = rows

        stamp = now.strftime("%Y%m%d_%H%M%S")
        storage_path = f"exports/{job.id}/{stamp}.{data.format}"

        # Format into output bytes
        if data.format == "json":
            content_bytes = json.dumps(combined_data, default=str, ensure_ascii=False, indent=2).encode("utf-8")
        else:
            # CSV format: output primary dataset or concatenated
            output = io.StringIO()
            writer = csv.writer(output)
            first_dataset = data.dataset_keys[0]
            rows = combined_data.get(first_dataset, [])
            if rows:
                writer.writerow(rows[0].keys())
                for r in rows:
                    writer.writerow(r.values())
            content_bytes = output.getvalue().encode("utf-8")

        total_bytes = len(content_bytes)

        job.status = "completed"
        job.row_count = total_rows
        job.size_bytes = total_bytes
        job.storage_path = storage_path
        job.completed_at = datetime.utcnow()

        await self.session.commit()
        await self.session.refresh(job)

        return DataExportJobResponse.model_validate(job)

    async def list_jobs(self, limit: int = 50) -> List[DataExportJobResponse]:
        stmt = select(DataExportJob).order_by(DataExportJob.created_at.desc()).limit(limit)
        res = await self.session.execute(stmt)
        jobs = res.scalars().all()
        return [DataExportJobResponse.model_validate(j) for j in jobs]

    async def list_schedules(self) -> List[DataExportScheduleResponse]:
        stmt = select(DataExportSchedule).order_by(DataExportSchedule.created_at.desc())
        res = await self.session.execute(stmt)
        schedules = res.scalars().all()
        return [DataExportScheduleResponse.model_validate(s) for s in schedules]

    async def create_schedule(
        self,
        caller_id: UUID,
        data: CreateScheduleRequest,
    ) -> DataExportScheduleResponse:
        now = datetime.utcnow()
        sched = DataExportSchedule(
            dataset_keys=data.dataset_keys,
            format=data.format,
            frequency=data.frequency,
            next_run_at=next_run_for(data.frequency),
            is_active=True,
            created_by=caller_id,
            created_at=now,
            updated_at=now,
        )
        self.session.add(sched)
        await self.session.commit()
        await self.session.refresh(sched)
        return DataExportScheduleResponse.model_validate(sched)

    async def run_scheduled_exports(self) -> dict:
        """
        Ported Supabase Edge Function `run-scheduled-exports`.
        Finds all active schedules due for execution and runs export jobs.
        """
        now = datetime.utcnow()
        stmt = select(DataExportSchedule).where(
            DataExportSchedule.is_active == True,
            DataExportSchedule.next_run_at <= now,
        )
        res = await self.session.execute(stmt)
        due_schedules = res.scalars().all()

        results = []
        for sched in due_schedules:
            job_req = CreateExportJobRequest(
                dataset_keys=sched.dataset_keys,
                format=sched.format,
            )
            job = await self.create_export_job(caller_id=sched.created_by, data=job_req)

            sched.last_run_at = now
            sched.next_run_at = next_run_for(sched.frequency)
            sched.updated_at = now
            results.append({"schedule_id": str(sched.id), "status": "ok", "rows": job.row_count})

        await self.session.commit()
        return {"processed": len(due_schedules), "results": results}
