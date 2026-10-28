from typing import Optional, List, Union
from uuid import UUID
from datetime import datetime, date
from decimal import Decimal
from pydantic import BaseModel, Field


class RatingPeriodResponse(BaseModel):
    id: Union[UUID, str]
    semester_id: Union[UUID, str]
    kind: str
    status: str
    start_date: date
    end_date: date
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class RatingRecordCreate(BaseModel):
    student_id: UUID
    subject_id: UUID
    semester_id: UUID
    group_id: UUID
    kind: str = Field(description="'r1' ё 'r2'")
    score: float = Field(ge=0, le=100)
    notes: Optional[str] = None


class RatingResponse(BaseModel):
    id: Union[UUID, str]
    student_id: Union[UUID, str]
    subject_id: Union[UUID, str]
    semester_id: Union[UUID, str]
    group_id: Union[UUID, str]
    teacher_id: Union[UUID, str]
    kind: str
    score: float
    is_locked: bool
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CalculateFinalRequest(BaseModel):
    student_id: UUID
    subject_id: UUID
    semester_id: UUID
    r1_score: float = Field(ge=0, le=100)
    r2_score: float = Field(ge=0, le=100)
    exam_score: float = Field(ge=0, le=100)


class FinalResultResponse(BaseModel):
    id: Union[UUID, str]
    student_id: Union[UUID, str]
    subject_id: Union[UUID, str]
    semester_id: Union[UUID, str]
    r1_score: Optional[float] = None
    r2_score: Optional[float] = None
    exam_score: Optional[float] = None
    final_score: float
    letter_grade: str
    numeric_grade: Optional[int] = None
    verbal_label: Optional[str] = None
    is_passed: bool
    computed_at: datetime

    class Config:
        from_attributes = True


class NbRecordResponse(BaseModel):
    id: Union[UUID, str]
    student_id: Union[UUID, str]
    subject_id: Union[UUID, str]
    semester_id: Union[UUID, str]
    absence_count: int
    total_lessons: int
    attendance_pct: float
    is_nb: bool

    class Config:
        from_attributes = True
