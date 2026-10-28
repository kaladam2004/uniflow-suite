from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.parent_portal.schemas import (
    ChildSummaryResponse,
    ChildGradeResponse,
    ChildAttendanceResponse,
    ChildContractResponse,
)
from app.parent_portal.service import ParentPortalService

router = APIRouter(prefix="/parent", tags=["Parent Portal"])


@router.get("/children", response_model=List[ChildSummaryResponse])
async def list_children(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["parent", "super_admin"])),
):
    service = ParentPortalService(db)
    return await service.get_children(user_id=current_user.id)


@router.get("/children/{student_id}/grades", response_model=List[ChildGradeResponse])
async def get_child_grades(
    student_id: UUID,
    semester_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["parent", "super_admin"])),
):
    service = ParentPortalService(db)
    return await service.get_child_grades(
        user_id=current_user.id,
        student_id=student_id,
        semester_id=semester_id,
    )


@router.get("/children/{student_id}/attendance", response_model=List[ChildAttendanceResponse])
async def get_child_attendance(
    student_id: UUID,
    semester_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["parent", "super_admin"])),
):
    service = ParentPortalService(db)
    return await service.get_child_attendance(
        user_id=current_user.id,
        student_id=student_id,
        semester_id=semester_id,
    )


@router.get("/children/{student_id}/contracts", response_model=List[ChildContractResponse])
async def get_child_contracts(
    student_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["parent", "super_admin"])),
):
    service = ParentPortalService(db)
    return await service.get_child_contracts(
        user_id=current_user.id,
        student_id=student_id,
    )
