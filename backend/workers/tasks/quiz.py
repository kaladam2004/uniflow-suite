from __future__ import annotations
import asyncio
import uuid
from typing import Dict, Any, List
from sqlalchemy import text
from workers.celery_app import celery_app
from app.core.db import AsyncSessionLocal


@celery_app.task(name="workers.tasks.quiz.grade_async_attempt", bind=True)
def grade_async_attempt(self, attempt_id: str) -> Dict[str, Any]:
    async def _run():
        async with AsyncSessionLocal() as db:
            att_id = uuid.UUID(attempt_id)
            stmt = text("SELECT id, quiz_id, score, is_completed FROM quiz_attempts WHERE id = :aid")
            att = (await db.execute(stmt, {"aid": att_id})).mappings().first()
            if not att:
                return {"success": False, "error": "Кӯшиш ёфт нашуд"}

            return {"success": True, "attempt_id": attempt_id, "score": att["score"]}

    return asyncio.run(_run())
