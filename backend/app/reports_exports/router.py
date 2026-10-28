from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.reports_exports.schemas import (
    CreateExportJobRequest,
    DataExportJobResponse,
    CreateScheduleRequest,
    DataExportScheduleResponse,
)
from app.reports_exports.service import ReportsExportService

router = APIRouter(prefix="/reports-exports", tags=["Reports & Data Exports"])


@router.post("/jobs", response_model=DataExportJobResponse, status_code=status.HTTP_201_CREATED)
async def create_export_job(
    data: CreateExportJobRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "academic_council", "registrar", "dean"])),
):
    service = ReportsExportService(db)
    return await service.create_export_job(caller_id=current_user.id, data=data)


@router.get("/jobs", response_model=List[DataExportJobResponse])
async def list_export_jobs(
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "academic_council", "registrar", "dean"])),
):
    service = ReportsExportService(db)
    return await service.list_jobs(limit=limit)


@router.get("/schedules", response_model=List[DataExportScheduleResponse])
async def list_export_schedules(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "academic_council", "registrar", "dean"])),
):
    service = ReportsExportService(db)
    return await service.list_schedules()


@router.post("/schedules", response_model=DataExportScheduleResponse, status_code=status.HTTP_201_CREATED)
async def create_export_schedule(
    data: CreateScheduleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector"])),
):
    service = ReportsExportService(db)
    return await service.create_schedule(caller_id=current_user.id, data=data)


@router.post("/run-scheduled", status_code=status.HTTP_200_OK)
async def run_scheduled_exports(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin"])),
):
    """
    Ported Supabase Edge Function `run-scheduled-exports`.
    Executes all scheduled data exports due for generation.
    """
    service = ReportsExportService(db)
    return await service.run_scheduled_exports()
