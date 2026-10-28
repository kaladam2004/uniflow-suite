from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, CurrentUser
from app.auth.schemas import (
    LoginRequest,
    TokenResponse,
    RefreshTokenRequest,
    ChangePasswordRequest,
    AuthMeResponse,
    SwitchRoleRequest,
    LogoutRequest,
    UserInfo,
    UserProfileResponse,
    UserRoleResponse,
)
from app.auth.service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
async def login(
    request: LoginRequest,
    req: Request,
    db: AsyncSession = Depends(get_db),
):
    ip_address = req.client.host if req.client else None
    user_agent = req.headers.get("user-agent")
    service = AuthService(db)
    return await service.login(request, ip_address=ip_address, user_agent=user_agent)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    request: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.refresh(request.refresh_token)


@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout(
    request: LogoutRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AuthService(db)
    await service.logout(request.refresh_token)
    return {"message": "Баромадан бомуваффақият анҷом ёфт"}


@router.get("/me", response_model=AuthMeResponse)
async def get_me(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    user = await service.repo.get_user_by_id(current_user.id)
    if not user:
        return AuthMeResponse(
            user=UserInfo(id=str(current_user.id), email=current_user.email or ""),
            roles=[],
            active_role=current_user.active_role,
        )

    profile = user.profile
    roles = user.roles or []
    return AuthMeResponse(
        user=UserInfo(id=str(user.id), email=user.email or ""),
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
        primary_role=roles[0].role if roles else None,
        active_role=current_user.active_role,
    )


@router.post("/change-password", status_code=status.HTTP_200_OK)
async def change_password(
    request: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AuthService(db)
    await service.change_password(current_user.id, request.old_password, request.new_password)
    return {"message": "Гузарвожа бомуваффақият иваз карда шуд"}


@router.post("/switch-role", response_model=TokenResponse)
async def switch_role(
    request: SwitchRoleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AuthService(db)
    return await service.switch_role(current_user.id, request.role)
