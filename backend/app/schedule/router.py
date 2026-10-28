from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.schedule.service import ScheduleService
from app.schedule.schemas import (
    TimeSlotResponse, ClassroomResponse, ScheduleLessonResponse,
    ScheduleBulkSaveRequest, ConflictCheckRequest, ConflictCheckResponse,
    ReadinessCheckRequest, ReadinessCheckResponse
)

router = APIRouter(prefix="/schedule", tags=["Schedule"])


@router.get("/time-slots", response_model=List[TimeSlotResponse])
async def get_time_slots(
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    slots = await ScheduleService.get_time_slots(db)
    return slots


@router.get("/classrooms", response_model=List[ClassroomResponse])
async def get_classrooms(
    faculty_id: Optional[uuid.UUID] = Query(None),
    is_active: bool = Query(True),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    rooms = await ScheduleService.get_classrooms(db, faculty_id=faculty_id, is_active=is_active)
    return rooms


@router.get("/lessons", response_model=List[ScheduleLessonResponse])
async def list_lessons(
    semester_id: uuid.UUID = Query(...),
    group_id: Optional[uuid.UUID] = Query(None),
    teacher_id: Optional[uuid.UUID] = Query(None),
    classroom_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    lessons = await ScheduleService.list_lessons(
        db,
        semester_id=semester_id,
        group_id=group_id,
        teacher_id=teacher_id,
        classroom_id=classroom_id,
    )
    return lessons


@router.post("/save-transaction", status_code=status.HTTP_200_OK)
async def save_schedule_transaction(
    payload: ScheduleBulkSaveRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["super_admin", "dean", "vice_dean", "head_of_department", "academic_council"])),
):
    res = await ScheduleService.save_schedule_transaction(db, payload, current_user.id)
    return res


@router.post("/conflicts", response_model=ConflictCheckResponse)
async def check_conflicts(
    payload: ConflictCheckRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["super_admin", "dean", "vice_dean", "head_of_department", "academic_council", "registrar"])),
):
    res = await ScheduleService.check_conflicts(
        db,
        faculty_id=uuid.UUID(str(payload.faculty_id)),
        semester_id=uuid.UUID(str(payload.semester_id)),
    )
    return res


@router.post("/readiness", response_model=ReadinessCheckResponse)
async def check_readiness(
    payload: ReadinessCheckRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["super_admin", "dean", "vice_dean", "head_of_department", "academic_council", "registrar"])),
):
    res = await ScheduleService.check_readiness(
        db,
        faculty_id=uuid.UUID(str(payload.faculty_id)),
        semester_id=uuid.UUID(str(payload.semester_id)),
        group_id=uuid.UUID(str(payload.group_id)) if payload.group_id else None,
    )
    return res
