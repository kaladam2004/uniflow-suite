from __future__ import annotations
import asyncio
import uuid
from typing import Dict, Any, List
from workers.celery_app import celery_app
from app.core.db import AsyncSessionLocal
from app.schedule.service import ScheduleService


@celery_app.task(name="workers.tasks.schedule.optimize_faculty_schedule", bind=True)
def optimize_faculty_schedule(self, faculty_id: str, semester_id: str) -> Dict[str, Any]:
    async def _run():
        async with AsyncSessionLocal() as db:
            f_id = uuid.UUID(faculty_id)
            s_id = uuid.UUID(semester_id)
            readiness = await ScheduleService.check_readiness(db, f_id, s_id)
            conflicts = await ScheduleService.check_conflicts(db, f_id, s_id)
            return {
                "faculty_id": faculty_id,
                "semester_id": semester_id,
                "groups_count": len(readiness.groups),
                "conflicts_count": len(conflicts.conflicts),
                "hard_conflicts": conflicts.summary.hard,
                "warnings": conflicts.summary.warning,
            }

    return asyncio.run(_run())
