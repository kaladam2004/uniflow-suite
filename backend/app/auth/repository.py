from datetime import datetime
from typing import Optional, List
from uuid import UUID
from sqlalchemy import select, update, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth.models import AuthUser, Profile, UserRole


class AuthRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_user_by_email(self, email: str) -> Optional[AuthUser]:
        stmt = (
            select(AuthUser)
            .options(selectinload(AuthUser.profile), selectinload(AuthUser.roles))
            .where(AuthUser.email == email, AuthUser.deleted_at.is_(None))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_user_by_id(self, user_id: UUID) -> Optional[AuthUser]:
        stmt = (
            select(AuthUser)
            .options(selectinload(AuthUser.profile), selectinload(AuthUser.roles))
            .where(AuthUser.id == user_id, AuthUser.deleted_at.is_(None))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_profile(self, user_id: UUID) -> Optional[Profile]:
        stmt = select(Profile).where(Profile.user_id == user_id, Profile.deleted_at.is_(None))
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_active_roles(self, user_id: UUID) -> List[UserRole]:
        stmt = select(UserRole).where(
            UserRole.user_id == user_id,
            UserRole.revoked_at.is_(None),
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def update_last_sign_in(self, user_id: UUID) -> None:
        now = datetime.utcnow()
        await self.session.execute(
            update(AuthUser).where(AuthUser.id == user_id).values(last_sign_in_at=now, updated_at=now)
        )
        await self.session.execute(
            update(Profile).where(Profile.user_id == user_id).values(last_login_at=now, updated_at=now)
        )

    async def update_password(self, user_id: UUID, encrypted_password: str) -> None:
        now = datetime.utcnow()
        await self.session.execute(
            update(AuthUser)
            .where(AuthUser.id == user_id)
            .values(encrypted_password=encrypted_password, updated_at=now)
        )
        await self.session.execute(
            update(Profile)
            .where(Profile.user_id == user_id)
            .values(must_change_password=False, updated_at=now)
        )

    async def record_login_history(
        self,
        user_id: UUID,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        status: str = "success",
    ) -> None:
        try:
            await self.session.execute(
                text(
                    """
                    INSERT INTO public.login_history (user_id, ip_address, user_agent, status, created_at)
                    VALUES (:user_id, :ip_address, :user_agent, :status, now())
                    """
                ),
                {
                    "user_id": user_id,
                    "ip_address": ip_address,
                    "user_agent": user_agent,
                    "status": status,
                },
            )
        except Exception:
            # Login history logging should never block the login flow
            pass
