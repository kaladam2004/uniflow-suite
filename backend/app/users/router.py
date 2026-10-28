from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.core.pagination import PaginatedResponse
from app.users.schemas import (
    CreateUserRequest,
    CreatedUserResponse,
    UpdateProfileRequest,
    ProfileResponse,
)
from app.users.service import UserService

router = APIRouter(prefix="/users", tags=["Users & Profiles"])


@router.post("/admin-manage", response_model=CreatedUserResponse, status_code=status.HTTP_201_CREATED)
async def admin_manage_user(
    request: CreateUserRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Ported Supabase Edge Function `admin-manage-user`.
    Creates a new user, profile, and assigns the requested role.
    """
    service = UserService(db)
    return await service.create_user(
        caller_id=current_user.id,
        caller_roles=current_user.roles,
        data=request,
    )


@router.get("/profiles", response_model=PaginatedResponse[ProfileResponse])
async def list_profiles(
    search: Optional[str] = Query(None, description="Ҷустуҷӯ аз рӯи ном, email ё телефон"),
    role: Optional[str] = Query(None, description="Филтр аз рӯи нақш"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = UserService(db)
    return await service.list_profiles(search=search, role=role, page=page, page_size=page_size)


@router.get("/profiles/{user_id}", response_model=ProfileResponse)
async def get_profile(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = UserService(db)
    return await service.get_profile(user_id)


@router.patch("/profiles/{user_id}", response_model=ProfileResponse)
async def update_profile(
    user_id: UUID,
    request: UpdateProfileRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = UserService(db)
    return await service.update_profile(
        caller_id=current_user.id,
        caller_roles=current_user.roles,
        user_id=user_id,
        data=request,
    )
