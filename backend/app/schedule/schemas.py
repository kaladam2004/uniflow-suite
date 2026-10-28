from __future__ import annotations
import uuid
from datetime import datetime, time
from typing import Optional, List, Any, Union
from pydantic import BaseModel, ConfigDict, Field


class TimeSlotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    slot_number: int
    start_time: time
    end_time: time


class ClassroomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    building: str
    number: str
    capacity: int
    type: str
    faculty_id: Optional[Union[uuid.UUID, str]] = None
    notes: Optional[str] = None
    is_active: bool
    is_laboratory: bool
    condition: str
    has_projector: bool
    has_smart_board: bool
    floor: Optional[int] = None


class ScheduleLessonItem(BaseModel):
    id: Optional[Union[uuid.UUID, str]] = None
    semester_id: Union[uuid.UUID, str]
    group_id: Union[uuid.UUID, str]
    subject_id: Union[uuid.UUID, str]
    teacher_id: Union[uuid.UUID, str]
    classroom_id: Optional[Union[uuid.UUID, str]] = None
    time_slot_id: Union[uuid.UUID, str]
    weekday: str
    week_type: str = "both"
    lesson_kind: str
    subgroup: Optional[int] = None
    notes: Optional[str] = None


class ScheduleLessonResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]
    group_id: Union[uuid.UUID, str]
    subject_id: Union[uuid.UUID, str]
    teacher_id: Union[uuid.UUID, str]
    classroom_id: Optional[Union[uuid.UUID, str]] = None
    time_slot_id: Union[uuid.UUID, str]
    weekday: str
    week_type: str
    lesson_kind: str
    subgroup: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    # Expanded relation fields when joined
    group_name: Optional[str] = None
    subject_name: Optional[str] = None
    teacher_name: Optional[str] = None
    classroom_name: Optional[str] = None


class ScheduleBulkSaveRequest(BaseModel):
    group_id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]
    lessons: List[ScheduleLessonItem]
    save_as_version: bool = True
    version_notes: Optional[str] = None


class ConflictCheckRequest(BaseModel):
    faculty_id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]


class ConflictItem(BaseModel):
    type: str  # teacher_double_booking, room_double_booking, group_double_booking, availability_violation, room_type_mismatch, room_capacity_exceeded
    severity: str  # hard, warning
    lesson_ids: List[Union[uuid.UUID, str]]
    weekday: str
    message_tg: str


class ConflictSummary(BaseModel):
    hard: int
    warning: int


class ConflictCheckResponse(BaseModel):
    conflicts: List[ConflictItem]
    summary: ConflictSummary


class ReadinessCheckRequest(BaseModel):
    faculty_id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]
    group_id: Optional[Union[uuid.UUID, str]] = None


class SubjectHours(BaseModel):
    lecture_hours: int = 0
    seminar_hours: int = 0
    lab_hours: int = 0


class CoverageRow(BaseModel):
    subject_id: Union[uuid.UUID, str]
    subject_name: Optional[str] = None
    lecture_hours: int = 0
    seminar_hours: int = 0
    lab_hours: int = 0
    required: Optional[SubjectHours] = None
    status: str  # ok, under, over, misallocated, not_in_curriculum


class GroupReadiness(BaseModel):
    group_id: Union[uuid.UUID, str]
    group_name: str
    curriculum_configured: bool
    curriculum_plan_id: Optional[Union[uuid.UUID, str]] = None
    curriculum_semester_number: Optional[int] = None
    coverage: List[CoverageRow]
    coverage_ok: bool


class TeacherWorkload(BaseModel):
    teacher_id: Union[uuid.UUID, str]
    teacher_name: Optional[str] = None
    assigned_hours_per_week: int
    weekly_hours_limit: Optional[int] = None
    status: str  # ok, over, no_limit_configured


class TeacherWithoutAvailability(BaseModel):
    teacher_id: Union[uuid.UUID, str]
    teacher_name: Optional[str] = None


class ReadinessCheckResponse(BaseModel):
    groups: List[GroupReadiness]
    teacher_workload: List[TeacherWorkload]
    teachers_without_availability: List[TeacherWithoutAvailability]


class ScheduleVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    group_id: Union[uuid.UUID, str]
    semester_id: Union[uuid.UUID, str]
    version_no: int
    shift: Optional[str] = None
    is_active: bool
    status: str
    notes: Optional[str] = None
    created_at: datetime
    submitted_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    rejected_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
