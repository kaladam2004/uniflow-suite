from __future__ import annotations
import uuid
from datetime import datetime, date
from typing import Optional, List, Union
from pydantic import BaseModel, ConfigDict


class LessonInstanceCreate(BaseModel):
    schedule_lesson_id: Union[uuid.UUID, str]
    lesson_date: date
    topic: Optional[str] = None
    is_held: bool = True
    cancelled_reason: Optional[str] = None


class LessonInstanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    schedule_lesson_id: Union[uuid.UUID, str]
    lesson_date: date
    topic: Optional[str] = None
    is_held: bool
    cancelled_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AttendanceItem(BaseModel):
    student_id: Union[uuid.UUID, str]
    status: str  # present, absent, excused, late
    notes: Optional[str] = None


class AttendanceBulkSave(BaseModel):
    lesson_instance_id: Union[uuid.UUID, str]
    records: List[AttendanceItem]


class AttendanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    lesson_instance_id: Union[uuid.UUID, str]
    student_id: Union[uuid.UUID, str]
    status: str
    notes: Optional[str] = None
    recorded_by: Optional[Union[uuid.UUID, str]] = None
    created_at: datetime
    updated_at: datetime
