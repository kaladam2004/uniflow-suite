from __future__ import annotations
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, ConfigDict


class ExamCreate(BaseModel):
    semester_id: Union[uuid.UUID, str]
    subject_id: Union[uuid.UUID, str]
    group_id: Union[uuid.UUID, str]
    examiner_id: Union[uuid.UUID, str]
    classroom_id: Optional[Union[uuid.UUID, str]] = None
    exam_date: datetime
    duration_minutes: int = 90
    session: str = "winter"
    status: str = "scheduled"
    notes: Optional[str] = None


class ExamResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]
    subject_id: Union[uuid.UUID, str]
    group_id: Union[uuid.UUID, str]
    examiner_id: Union[uuid.UUID, str]
    classroom_id: Optional[Union[uuid.UUID, str]] = None
    exam_date: datetime
    duration_minutes: int
    session: str
    status: str
    is_published: bool
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    subject_name: Optional[str] = None
    group_name: Optional[str] = None
    examiner_name: Optional[str] = None


class ExamResultItem(BaseModel):
    student_id: Union[uuid.UUID, str]
    score: Optional[Decimal] = None
    is_absent: bool = False
    absent_reason: Optional[str] = None
    notes: Optional[str] = None


class ExamResultBulkSave(BaseModel):
    exam_id: Union[uuid.UUID, str]
    results: List[ExamResultItem]
    lock: bool = False


class ExamResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    exam_id: Union[uuid.UUID, str]
    student_id: Union[uuid.UUID, str]
    score: Optional[Decimal] = None
    is_absent: bool
    absent_reason: Optional[str] = None
    is_locked: bool
    locked_at: Optional[datetime] = None
    student_name: Optional[str] = None


class LiveAnswerGradeRequest(BaseModel):
    session_id: Union[uuid.UUID, str]
    question_id: Union[uuid.UUID, str]
    answer_payload: Dict[str, Any]
    response_time_ms: Optional[int] = 0


class LiveAnswerGradeResponse(BaseModel):
    is_correct: bool
    points_earned: int
