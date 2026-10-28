from typing import AsyncGenerator, List, Optional
from fastapi import Depends, Header, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.db import AsyncSessionLocal, set_rls_session_context
from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.security import decode_token

security_scheme = HTTPBearer(auto_error=False)


class CurrentUser(BaseModel):
    id: str
    email: str
    roles: List[str] = []
    active_role: Optional[str] = None
    claims: dict = {}

    def has_role(self, role: str) -> bool:
        return role in self.roles or self.active_role == role

    def has_any_role(self, roles: List[str]) -> bool:
        return any(self.has_role(r) for r in roles)


async def get_current_user_optional(
    request: Request,
    auth_header: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
) -> Optional[CurrentUser]:
    if not auth_header or not auth_header.credentials:
        return None

    try:
        payload = decode_token(auth_header.credentials)
        user_id = payload.get("sub")
        email = payload.get("email", "")
        roles = payload.get("roles", [])
        active_role = payload.get("active_role") or (roles[0] if roles else None)

        if not user_id:
            return None

        current_user = CurrentUser(
            id=str(user_id),
            email=email,
            roles=roles,
            active_role=active_role,
            claims=payload,
        )
        request.state.user_id = str(user_id)
        request.state.current_user = current_user
        return current_user
    except Exception:
        return None


async def get_current_user(
    user: Optional[CurrentUser] = Depends(get_current_user_optional),
) -> CurrentUser:
    if not user:
        raise UnauthorizedException("Барои дастрасӣ ворид шудан (login) лозим аст")
    return user


def require_roles(allowed_roles: List[str]):
    async def role_checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        # Super admin always has full access
        if user.has_role("super_admin"):
            return user
        if not user.has_any_role(allowed_roles):
            raise ForbiddenException(f"Ин амал барои нақши Шумо дастрас нест ({user.active_role})")
        return user

    return role_checker


async def get_db(
    user: Optional[CurrentUser] = Depends(get_current_user_optional),
) -> AsyncGenerator[AsyncSession, None]:
    """
    Primary database session dependency.
    Automatically sets transaction-local GUCs for Postgres RLS:
      - request.jwt.claim.sub
      - request.jwt.claims
    """
    async with AsyncSessionLocal() as session:
        try:
            # Set RLS session context inside the transaction
            sub = user.id if user else None
            claims = user.claims if user else {}
            await set_rls_session_context(session, sub, claims)

            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
