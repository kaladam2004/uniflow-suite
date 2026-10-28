from __future__ import annotations
import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy import select, and_, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError
from app.announcements.models import Announcement, AnnouncementRead
from app.announcements.schemas import AnnouncementCreate


class AnnouncementService:
    @staticmethod
    async def list_announcements(
        db: AsyncSession,
        current_user_id: uuid.UUID,
        category: Optional[str] = None,
        priority: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        where_clauses = ["a.deleted_at IS NULL", "a.is_published = true"]
        params: Dict[str, Any] = {"uid": current_user_id}
        if category:
            where_clauses.append("a.category = :category")
            params["category"] = category
        if priority:
            where_clauses.append("a.priority = :priority")
            params["priority"] = priority

        where_sql = " AND ".join(where_clauses)
        q = text(f"""
            SELECT a.id, a.author_id, a.title, a.body, a.audience, a.faculty_id,
                   a.group_id, a.target_role, a.category, a.priority, a.is_published,
                   a.is_pinned, a.requires_ack, a.published_at, a.expires_at, a.created_at,
                   TRIM(CONCAT(p.last_name, ' ', p.first_name)) AS author_name,
                   (ar.read_at IS NOT NULL) AS is_read,
                   (ar.acknowledged_at IS NOT NULL) AS is_acknowledged
            FROM announcements a
            JOIN profiles p ON p.user_id = a.author_id
            LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = :uid
            WHERE {where_sql}
            ORDER BY a.is_pinned DESC, a.created_at DESC
        """)
        res = await db.execute(q, params)
        return [dict(r) for r in res.mappings().all()]

    @staticmethod
    async def create_announcement(
        db: AsyncSession, payload: AnnouncementCreate, author_id: uuid.UUID
    ) -> Announcement:
        ann = Announcement(
            id=uuid.uuid4(),
            author_id=author_id,
            title=payload.title,
            body=payload.body,
            audience=payload.audience,
            faculty_id=uuid.UUID(str(payload.faculty_id)) if payload.faculty_id else None,
            group_id=uuid.UUID(str(payload.group_id)) if payload.group_id else None,
            target_role=payload.target_role,
            category=payload.category,
            priority=payload.priority,
            is_pinned=payload.is_pinned,
            requires_ack=payload.requires_ack,
            expires_at=payload.expires_at,
        )
        db.add(ann)
        await db.commit()
        await db.refresh(ann)
        return ann

    @staticmethod
    async def acknowledge_announcement(
        db: AsyncSession, announcement_id: uuid.UUID, user_id: uuid.UUID
    ) -> Dict[str, Any]:
        stmt = select(AnnouncementRead).where(
            AnnouncementRead.announcement_id == announcement_id,
            AnnouncementRead.user_id == user_id,
        )
        read_row = (await db.execute(stmt)).scalars().first()
        now = datetime.utcnow()
        if not read_row:
            read_row = AnnouncementRead(
                id=uuid.uuid4(),
                announcement_id=announcement_id,
                user_id=user_id,
                read_at=now,
                acknowledged_at=now,
            )
            db.add(read_row)
        else:
            read_row.acknowledged_at = now

        await db.commit()
        return {"success": True, "acknowledged_at": now.isoformat()}
