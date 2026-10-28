from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.exams.service import ExamService
from app.exams.schemas import (
    ExamCreate, ExamResponse, ExamResultBulkSave, ExamResultResponse,
    LiveAnswerGradeRequest, LiveAnswerGradeResponse
)

router = APIRouter(prefix="/exams", tags=["Exams & Live Assessment"])


@router.get("", response_model=List[ExamResponse])
async def list_exams(
    semester_id: uuid.UUID = Query(...),
    group_id: Optional[uuid.UUID] = Query(None),
    subject_id: Optional[uuid.UUID] = Query(None),
    examiner_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    exams = await ExamService.list_exams(
        db,
        semester_id=semester_id,
        group_id=group_id,
        subject_id=subject_id,
        examiner_id=examiner_id,
    )
    return exams


@router.post("", response_model=ExamResponse, status_code=status.HTTP_201_CREATED)
async def create_exam(
    payload: ExamCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["super_admin", "dean", "vice_dean", "head_of_department", "academic_council"])),
):
    exam = await ExamService.create_exam(db, payload)
    return exam


@router.get("/{exam_id}/results")
async def get_exam_results(
    exam_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    results = await ExamService.get_exam_results(db, exam_id)
    return results


@router.post("/{exam_id}/results/bulk", status_code=status.HTTP_200_OK)
async def save_exam_results_bulk(
    exam_id: uuid.UUID,
    payload: ExamResultBulkSave,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["teacher", "super_admin", "dean", "vice_dean", "academic_council"])),
):
    payload.exam_id = exam_id
    res = await ExamService.save_exam_results_bulk(db, payload, current_user.id)
    return res


@router.post("/grade-live-answer", response_model=LiveAnswerGradeResponse)
async def grade_live_answer(
    payload: LiveAnswerGradeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    res = await ExamService.grade_live_answer(db, payload, current_user.id)
    return res
