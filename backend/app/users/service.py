import random
import string
from typing import Optional, List
from uuid import UUID, uuid4
from datetime import datetime

from sqlalchemy import select, update, func, or_, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    AuthenticationError,
    AuthorizationError,
    BadRequestError,
    ConflictException,
    NotFoundException,
)
from app.core.security import hash_password
from app.core.pagination import paginate_query, PaginatedResponse
from app.auth.models import AuthUser, Profile, UserRole
from app.users.schemas import (
    CreateUserRequest,
    CreatedUserResponse,
    UpdateProfileRequest,
    GrantRoleRequest,
    ProfileResponse,
)

ASSIGNABLE_ROLES = {
    "super_admin": [
        "super_admin", "rector", "academic_council", "dean", "vice_dean",
        "head_of_department", "teacher", "curator", "student", "parent",
        "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
    ],
    "rector": [
        "rector", "academic_council", "dean", "vice_dean", "head_of_department",
        "teacher", "curator", "student", "parent", "registrar", "librarian",
        "dormitory_manager", "exam_manager", "test_center_admin",
    ],
    "registrar": ["student", "parent", "teacher", "curator"],
    "dean": ["teacher"],
    "head_of_department": ["teacher"],
}


def generate_temp_password() -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
    p = "".join(random.choice(chars) for _ in range(10))
    return p + "!1Aa"


class UserService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_user(
        self,
        caller_id: UUID,
        caller_roles: List[str],
        data: CreateUserRequest,
    ) -> CreatedUserResponse:
        # Check permissions
        is_super_admin = "super_admin" in caller_roles
        allowed_roles = set()
        for r in caller_roles:
            allowed_roles.update(ASSIGNABLE_ROLES.get(r, []))

        if not is_super_admin and data.role not in allowed_roles:
            raise AuthorizationError("Шумо ҳуқуқи додани ин нақшро надоред")

        # Check existing email
        stmt = select(AuthUser).where(AuthUser.email == data.email)
        res = await self.session.execute(stmt)
        if res.scalar_one_or_none():
            raise ConflictException("Ин почтаи электронӣ аллакай дар система мавҷуд аст")

        temp_password = generate_temp_password()
        encrypted_pw = hash_password(temp_password)
        new_user_id = uuid4()
        now = datetime.utcnow()

        # 1. Insert auth.users
        await self.session.execute(
            text(
                """
                INSERT INTO auth.users (
                    id, aud, role, email, encrypted_password, email_confirmed_at,
                    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
                ) VALUES (
                    :id, 'authenticated', 'authenticated', :email, :password, now(),
                    '{"provider":"email","providers":["email"]}'::jsonb,
                    cast(:user_meta as jsonb), now(), now()
                )
                """
            ),
            {
                "id": str(new_user_id),
                "email": data.email,
                "password": encrypted_pw,
                "user_meta": f'{{"first_name": "{data.first_name}", "last_name": "{data.last_name}", "locale": "tg"}}',
            },
        )

        # 2. Upsert profile
        await self.session.execute(
            text(
                """
                INSERT INTO public.profiles (
                    user_id, email, first_name, last_name, locale, status,
                    must_change_password, created_at, updated_at
                ) VALUES (
                    :user_id, :email, :first_name, :last_name, 'tg', 'active',
                    true, now(), now()
                )
                ON CONFLICT (user_id) DO UPDATE SET
                    first_name = EXCLUDED.first_name,
                    last_name = EXCLUDED.last_name,
                    status = 'active',
                    must_change_password = true,
                    updated_at = now()
                """
            ),
            {
                "user_id": str(new_user_id),
                "email": data.email,
                "first_name": data.first_name,
                "last_name": data.last_name,
            },
        )

        # 3. Assign role
        await self.session.execute(
            text(
                """
                INSERT INTO public.user_roles (
                    user_id, role, faculty_id, department_id, group_id, granted_by, granted_at
                ) VALUES (
                    :user_id, CAST(:role AS app_role), :faculty_id, :department_id, :group_id, :granted_by, now()
                )
                """
            ),
            {
                "user_id": str(new_user_id),
                "role": data.role,
                "faculty_id": str(data.faculty_id) if data.faculty_id else None,
                "department_id": str(data.department_id) if data.department_id else None,
                "group_id": str(data.group_id) if data.group_id else None,
                "granted_by": str(caller_id),
            },
        )

        await self.session.commit()

        return CreatedUserResponse(
            user_id=str(new_user_id),
            email=data.email,
            temp_password=temp_password,
            message="Корбар бо муваффақият сохта шуд",
        )

    async def list_profiles(
        self,
        search: Optional[str] = None,
        role: Optional[str] = None,
        page: int = 1,
        page_size: int = 50,
    ) -> PaginatedResponse[ProfileResponse]:
        query = (
            select(Profile)
            .options(selectinload(Profile.user).selectinload(AuthUser.roles))
            .where(Profile.deleted_at.is_(None))
            .order_by(Profile.created_at.desc())
        )

        if search:
            query = query.where(
                or_(
                    Profile.first_name.ilike(f"%{search}%"),
                    Profile.last_name.ilike(f"%{search}%"),
                    Profile.email.ilike(f"%{search}%"),
                    Profile.phone.ilike(f"%{search}%"),
                )
            )

        paginated = await paginate_query(self.session, query, page=page, page_size=page_size)

        items = []
        for p in paginated.items:
            roles = [r.role for r in p.user.roles if not r.revoked_at] if p.user and p.user.roles else []
            if role and role not in roles:
                continue
            items.append(
                ProfileResponse(
                    id=str(p.id),
                    user_id=str(p.user_id),
                    first_name=p.first_name,
                    last_name=p.last_name,
                    middle_name=p.middle_name,
                    email=p.email,
                    phone=p.phone,
                    avatar_url=p.avatar_url,
                    locale=p.locale or "tg",
                    status=p.status or "active",
                    must_change_password=p.must_change_password,
                    last_login_at=p.last_login_at,
                    roles=roles,
                )
            )

        return PaginatedResponse(
            items=items,
            total=paginated.total,
            page=paginated.page,
            page_size=paginated.page_size,
            total_pages=paginated.total_pages,
        )

    async def get_profile(self, user_id: UUID) -> ProfileResponse:
        stmt = (
            select(Profile)
            .options(selectinload(Profile.user).selectinload(AuthUser.roles))
            .where(Profile.user_id == user_id, Profile.deleted_at.is_(None))
        )
        res = await self.session.execute(stmt)
        p = res.scalar_one_or_none()
        if not p:
            raise NotFoundException("Профили корбар ёфт нашуд")

        roles = [r.role for r in p.user.roles if not r.revoked_at] if p.user and p.user.roles else []
        return ProfileResponse(
            id=str(p.id),
            user_id=str(p.user_id),
            first_name=p.first_name,
            last_name=p.last_name,
            middle_name=p.middle_name,
            email=p.email,
            phone=p.phone,
            avatar_url=p.avatar_url,
            locale=p.locale or "tg",
            status=p.status or "active",
            must_change_password=p.must_change_password,
            last_login_at=p.last_login_at,
            roles=roles,
        )

    async def update_profile(
        self,
        caller_id: UUID,
        caller_roles: List[str],
        user_id: UUID,
        data: UpdateProfileRequest,
    ) -> ProfileResponse:
        is_self = caller_id == user_id
        is_admin = any(r in ["super_admin", "rector", "registrar"] for r in caller_roles)

        if not is_self and not is_admin:
            raise AuthorizationError("Шумо ҳуқуқи таҳрири ин профилро надоред")

        stmt = select(Profile).where(Profile.user_id == user_id, Profile.deleted_at.is_(None))
        res = await self.session.execute(stmt)
        p = res.scalar_one_or_none()
        if not p:
            raise NotFoundException("Профили корбар ёфт нашуд")

        update_values = data.model_dump(exclude_unset=True)
        if update_values:
            update_values["updated_at"] = datetime.utcnow()
            await self.session.execute(
                update(Profile).where(Profile.user_id == user_id).values(**update_values)
            )
            await self.session.commit()

        return await self.get_profile(user_id)
