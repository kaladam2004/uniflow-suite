from datetime import datetime
from typing import List, Optional
from uuid import UUID
from sqlalchemy import select, update, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.notifications.models import Notification
from app.notifications.schemas import NotificationResponse, NotificationCreate


class NotificationService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_notifications(
        self,
        user_id: UUID,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[NotificationResponse]:
        query = select(Notification).where(Notification.user_id == user_id)
        if status:
            query = query.where(Notification.status == status)
        query = query.order_by(Notification.created_at.desc()).limit(limit).offset(offset)

        res = await self.session.execute(query)
        notifications = res.scalars().all()
        return [NotificationResponse.model_validate(n) for n in notifications]

    async def get_unread_count(self, user_id: UUID) -> int:
        stmt = select(func.count(Notification.id)).where(
            Notification.user_id == user_id,
            Notification.status == "unread",
        )
        res = await self.session.execute(stmt)
        return res.scalar() or 0

    async def mark_as_read(self, user_id: UUID, notification_id: UUID) -> bool:
        stmt = (
            update(Notification)
            .where(Notification.id == notification_id, Notification.user_id == user_id)
            .values(status="read", read_at=datetime.utcnow())
        )
        res = await self.session.execute(stmt)
        await self.session.commit()
        return (res.rowcount or 0) > 0

    async def mark_all_as_read(self, user_id: UUID) -> int:
        stmt = (
            update(Notification)
            .where(Notification.user_id == user_id, Notification.status == "unread")
            .values(status="read", read_at=datetime.utcnow())
        )
        res = await self.session.execute(stmt)
        await self.session.commit()
        return res.rowcount or 0

    async def create_notification(self, data: NotificationCreate) -> NotificationResponse:
        n = Notification(
            user_id=data.user_id,
            title=data.title,
            body=data.body,
            type=data.type,
            entity_type=data.entity_type,
            entity_id=data.entity_id,
            status="unread",
        )
        self.session.add(n)
        await self.session.commit()
        await self.session.refresh(n)
        return NotificationResponse.model_validate(n)
