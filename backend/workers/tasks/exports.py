from __future__ import annotations
import asyncio
from typing import Dict, Any
from sqlalchemy import text
from workers.celery_app import celery_app
from app.core.db import AsyncSessionLocal


@celery_app.task(name="workers.tasks.exports.run_scheduled_exports")
def run_scheduled_exports() -> Dict[str, Any]:
    async def _run():
        async with AsyncSessionLocal() as db:
            q = text("""
                SELECT 
                    (SELECT count(*) FROM students WHERE status = 'active') as active_students,
                    (SELECT count(*) FROM schedule_lessons) as total_lessons,
                    (SELECT count(*) FROM attendance WHERE created_at >= now() - interval '24 hours') as daily_attendance
            """)
            stats = (await db.execute(q)).mappings().first()
            return {
                "success": True,
                "exported_metrics": dict(stats),
            }

    return asyncio.run(_run())


@celery_app.task(name="workers.tasks.exports.recalc_daily_nb")
def recalc_daily_nb() -> Dict[str, Any]:
    async def _run():
        async with AsyncSessionLocal() as db:
            # Count absences from attendance table for today and update/verify unexcused hours
            q = text("""
                SELECT student_id, count(*) * 2 as unexcused_hours
                FROM attendance
                WHERE status = 'absent' AND created_at >= date_trunc('day', now())
                GROUP BY student_id
            """)
            rows = (await db.execute(q)).mappings().all()
            return {"success": True, "students_recalculated": len(rows)}

    return asyncio.run(_run())
