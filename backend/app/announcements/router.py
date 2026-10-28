from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.announcements.service import AnnouncementService
from app.announcements.schemas import AnnouncementCreate, AnnouncementResponse

router = APIRouter(prefix="/announcements", tags=["Announcements"])


@router.get("", response_model=List[AnnouncementResponse])
async def list_announcements(
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    announcements = await AnnouncementService.list_announcements(
        db, current_user_id=current_user.id, category=category, priority=priority
    )
    return announcements


@router.post("", response_model=AnnouncementResponse, status_code=status.HTTP_201_CREATED)
async def create_announcement(
    payload: AnnouncementCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["rector", "dean", "vice_dean", "super_admin", "head_of_department"])),
):
    ann = await AnnouncementService.create_announcement(db, payload, current_user.id)
    return ann


@router.post("/{announcement_id}/acknowledge")
async def acknowledge_announcement(
    announcement_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    res = await AnnouncementService.acknowledge_announcement(db, announcement_id, current_user.id)
    return res
