from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.journal.service import JournalService
from app.journal.schemas import (
    LessonInstanceCreate, LessonInstanceResponse, AttendanceBulkSave
)

router = APIRouter(prefix="/journal", tags=["Journal & Attendance"])


@router.post("/instances", response_model=LessonInstanceResponse)
async def create_or_update_instance(
    payload: LessonInstanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["teacher", "super_admin", "dean", "vice_dean", "head_of_department"])),
):
    instance = await JournalService.create_or_get_instance(db, payload)
    return instance


@router.post("/attendance/bulk", status_code=status.HTTP_200_OK)
async def save_attendance_bulk(
    payload: AttendanceBulkSave,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["teacher", "super_admin", "dean", "vice_dean"])),
):
    res = await JournalService.save_attendance_bulk(db, payload, current_user.id)
    return res


@router.get("/grid")
async def get_journal_grid(
    schedule_lesson_id: uuid.UUID = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    grid = await JournalService.get_journal_grid(db, schedule_lesson_id)
    return grid
