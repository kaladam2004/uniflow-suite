from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.ratings.schemas import (
    RatingPeriodResponse,
    RatingRecordCreate,
    RatingResponse,
    CalculateFinalRequest,
    FinalResultResponse,
)
from app.ratings.service import RatingService

router = APIRouter(prefix="/ratings", tags=["Ratings & Grading"])


@router.get("/periods", response_model=List[RatingPeriodResponse])
async def list_rating_periods(
    semester_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = RatingService(db)
    return await service.list_periods(semester_id=semester_id)


@router.post("", response_model=RatingResponse, status_code=status.HTTP_201_CREATED)
async def record_rating(
    data: RatingRecordCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "dean", "vice_dean", "teacher"])),
):
    service = RatingService(db)
    return await service.record_rating(teacher_id=current_user.id, data=data)


@router.get("/student/{student_id}", response_model=List[RatingResponse])
async def get_student_ratings(
    student_id: UUID,
    semester_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = RatingService(db)
    return await service.get_student_ratings(student_id=student_id, semester_id=semester_id)


@router.post("/calculate-final", response_model=FinalResultResponse)
async def calculate_final(
    data: CalculateFinalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "dean", "vice_dean", "exam_manager", "teacher"])),
):
    """
    Computes final grade using formula:
    final_score = ((R1 + R2)/4 - 1) + (E/2 + 1)
    and assigns letter grade, GPA, and pass/fail status.
    """
    service = RatingService(db)
    return await service.calculate_and_save_final(data=data, recalculated_by=current_user.id)
