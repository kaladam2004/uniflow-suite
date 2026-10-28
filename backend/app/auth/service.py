from datetime import timedelta
from typing import Optional, List
from uuid import UUID
import json

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AuthenticationError, AuthorizationError, BadRequestError
from app.core.security import verify_password, hash_password, create_access_token, create_refresh_token, decode_token
from app.core.cache import cache_client
from app.auth.models import AuthUser, UserRole
from app.auth.repository import AuthRepository
from app.auth.schemas import (
    LoginRequest,
    TokenResponse,
    UserInfo,
    UserProfileResponse,
    UserRoleResponse,
    AuthMeResponse,
)

# Role priority order for selecting default active role if not explicitly requested
ROLE_PRIORITY = [
    "super_admin",
    "rector",
    "academic_council",
    "dean",
    "vice_dean",
    "head_of_department",
    "registrar",
    "exam_manager",
    "test_center_admin",
    "curator",
    "teacher",
    "librarian",
    "dormitory_manager",
    "student",
    "parent",
]


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repo = AuthRepository(session)

    def _pick_active_role(self, roles: List[UserRole], requested_role: Optional[str] = None) -> str:
        role_names = [r.role for r in roles]
        if requested_role and requested_role in role_names:
            return requested_role
        
        for priority_role in ROLE_PRIORITY:
            if priority_role in role_names:
                return priority_role
        
        return role_names[0] if role_names else "authenticated"

    def _build_token_claims(self, user: AuthUser, roles: List[UserRole], active_role: str) -> dict:
        matching_role = next((r for r in roles if r.role == active_role), None)
        return {
            "sub": str(user.id),
            "email": user.email,
            "role": "authenticated",
            "active_role": active_role,
            "user_role": active_role,
            "roles": [r.role for r in roles],
            "faculty_id": str(matching_role.faculty_id) if matching_role and matching_role.faculty_id else None,
            "department_id": str(matching_role.department_id) if matching_role and matching_role.department_id else None,
            "group_id": str(matching_role.group_id) if matching_role and matching_role.group_id else None,
            "user_metadata": user.raw_user_meta_data or {},
            "app_metadata": user.raw_app_meta_data or {},
        }

    async def login(
        self,
        request: LoginRequest,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> TokenResponse:
        user = await self.repo.get_user_by_email(request.email)
        if not user or not user.encrypted_password:
            raise AuthenticationError("Email ё гузарвожаи нодуруст")

        if not verify_password(request.password, user.encrypted_password):
            await self.repo.record_login_history(user.id, ip_address, user_agent, status="failed")
            raise AuthenticationError("Email ё гузарвожаи нодуруст")

        # Check if user is active in profiles
        profile = user.profile
        if profile and profile.status != "active":
            raise AuthenticationError(f"Ҳисоби корбар ғайрифаъол аст ({profile.status})")

        roles = user.roles or []
        active_role = self._pick_active_role(roles, request.active_role)

        claims = self._build_token_claims(user, roles, active_role)
        access_token = create_access_token(claims)
        refresh_token = create_refresh_token(claims)

        # Store refresh token in Redis for session tracking and revocation
        refresh_ttl = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400
        await cache_client.set(
            f"refresh_token:{refresh_token}",
            json.dumps({"user_id": str(user.id), "active_role": active_role}),
            expire_seconds=refresh_ttl,
        )

        await self.repo.update_last_sign_in(user.id)
        await self.repo.record_login_history(user.id, ip_address, user_agent, status="success")

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            user=UserInfo(id=str(user.id), email=user.email),
            profile=UserProfileResponse(
                id=str(profile.id),
                user_id=str(user.id),
                first_name=profile.first_name,
                last_name=profile.last_name,
                middle_name=profile.middle_name,
                email=profile.email,
                phone=profile.phone,
                avatar_url=profile.avatar_url,
                locale=profile.locale or "tg",
                status=profile.status or "active",
                must_change_password=profile.must_change_password,
            ) if profile else None,
            roles=[
                UserRoleResponse(
                    id=str(r.id),
                    role=r.role,
                    faculty_id=str(r.faculty_id) if r.faculty_id else None,
                    department_id=str(r.department_id) if r.department_id else None,
                    group_id=str(r.group_id) if r.group_id else None,
                )
                for r in roles
            ],
            active_role=active_role,
        )

    async def refresh(self, refresh_token: str) -> TokenResponse:
        session_data = await cache_client.get(f"refresh_token:{refresh_token}")
        if not session_data:
            raise AuthenticationError("Нишонаи навсозӣ беэътибор ё гузаштааст")

        data = json.loads(session_data)
        user_id = UUID(data["user_id"])
        saved_active_role = data.get("active_role")

        user = await self.repo.get_user_by_id(user_id)
        if not user:
            raise AuthenticationError("Корбар ёфт нашуд")

        profile = user.profile
        roles = user.roles or []
        active_role = self._pick_active_role(roles, saved_active_role)

        claims = self._build_token_claims(user, roles, active_role)
        new_access_token = create_access_token(claims)
        new_refresh_token = create_refresh_token(claims)

        # Invalidate old refresh token and save new one
        await cache_client.delete(f"refresh_token:{refresh_token}")
        refresh_ttl = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400
        await cache_client.set(
            f"refresh_token:{new_refresh_token}",
            json.dumps({"user_id": str(user.id), "active_role": active_role}),
            expire_seconds=refresh_ttl,
        )

        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_refresh_token,
            token_type="bearer",
            user=UserInfo(id=str(user.id), email=user.email),
            profile=UserProfileResponse(
                id=str(profile.id),
                user_id=str(user.id),
                first_name=profile.first_name,
                last_name=profile.last_name,
                middle_name=profile.middle_name,
                email=profile.email,
                phone=profile.phone,
                avatar_url=profile.avatar_url,
                locale=profile.locale or "tg",
                status=profile.status or "active",
                must_change_password=profile.must_change_password,
            ) if profile else None,
            roles=[
                UserRoleResponse(
                    id=str(r.id),
                    role=r.role,
                    faculty_id=str(r.faculty_id) if r.faculty_id else None,
                    department_id=str(r.department_id) if r.department_id else None,
                    group_id=str(r.group_id) if r.group_id else None,
                )
                for r in roles
            ],
            active_role=active_role,
        )

    async def logout(self, refresh_token: Optional[str] = None) -> None:
        if refresh_token:
            await cache_client.delete(f"refresh_token:{refresh_token}")

    async def change_password(self, user_id: UUID, old_pw: str, new_pw: str) -> None:
        user = await self.repo.get_user_by_id(user_id)
        if not user or not user.encrypted_password:
            raise AuthenticationError("Корбар ёфт нашуд")

        if not verify_password(old_pw, user.encrypted_password):
            raise BadRequestError("Гузарвожаи кӯҳна нодуруст аст")

        new_hash = hash_password(new_pw)
        await self.repo.update_password(user_id, new_hash)

    async def switch_role(self, user_id: UUID, target_role: str) -> TokenResponse:
        user = await self.repo.get_user_by_id(user_id)
        if not user:
            raise AuthenticationError("Корбар ёфт нашуд")

        roles = user.roles or []
        role_names = [r.role for r in roles]
        if target_role not in role_names:
            raise AuthorizationError(f"Шумо ба нақши '{target_role}' ҳуқуқ надоред")

        claims = self._build_token_claims(user, roles, target_role)
        access_token = create_access_token(claims)
        refresh_token = create_refresh_token(claims)

        refresh_ttl = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400
        await cache_client.set(
            f"refresh_token:{refresh_token}",
            json.dumps({"user_id": str(user.id), "active_role": target_role}),
            expire_seconds=refresh_ttl,
        )

        profile = user.profile
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            user=UserInfo(id=str(user.id), email=user.email),
            profile=UserProfileResponse(
                id=str(profile.id),
                user_id=str(user.id),
                first_name=profile.first_name,
                last_name=profile.last_name,
                middle_name=profile.middle_name,
                email=profile.email,
                phone=profile.phone,
                avatar_url=profile.avatar_url,
                locale=profile.locale or "tg",
                status=profile.status or "active",
                must_change_password=profile.must_change_password,
            ) if profile else None,
            roles=[
                UserRoleResponse(
                    id=str(r.id),
                    role=r.role,
                    faculty_id=str(r.faculty_id) if r.faculty_id else None,
                    department_id=str(r.department_id) if r.department_id else None,
                    group_id=str(r.group_id) if r.group_id else None,
                )
                for r in roles
            ],
            active_role=target_role,
        )
