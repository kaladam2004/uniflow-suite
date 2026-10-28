from typing import Optional, List, Any, Union
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field


class FacultyCreate(BaseModel):
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None


class FacultyResponse(BaseModel):
    id: Union[UUID, str]
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class DepartmentCreate(BaseModel):
    faculty_id: UUID
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None


class DepartmentResponse(BaseModel):
    id: Union[UUID, str]
    faculty_id: Union[UUID, str]
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None

    class Config:
        from_attributes = True


class GroupCreate(BaseModel):
    faculty_id: UUID
    department_id: Optional[UUID] = None
    curator_id: Optional[UUID] = None
    code: str
    name: str
    course: int = Field(ge=1, le=6)
    enrollment_year: Optional[int] = None
    shift: str = "shift1"


class GroupResponse(BaseModel):
    id: Union[UUID, str]
    faculty_id: Union[UUID, str]
    department_id: Optional[Union[UUID, str]] = None
    curator_id: Optional[Union[UUID, str]] = None
    code: str
    name: str
    course: int
    enrollment_year: Optional[int] = None
    shift: str
    is_active: bool

    class Config:
        from_attributes = True


class SubjectCreate(BaseModel):
    department_id: Optional[UUID] = None
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None


class SubjectResponse(BaseModel):
    id: Union[UUID, str]
    department_id: Optional[Union[UUID, str]] = None
    code: str
    name_tg: str
    name_ru: Optional[str] = None
    description: Optional[str] = None

    class Config:
        from_attributes = True


class CurriculumSubjectResponse(BaseModel):
    id: Union[UUID, str]
    curriculum_plan_id: Union[UUID, str]
    subject_id: Union[UUID, str]
    subject_name: Optional[str] = None
    subject_code: Optional[str] = None
    semester_number: int
    credits: float
    lecture_hours: int
    seminar_hours: int
    lab_hours: int
    srs_hours: int
    total_hours: int
    exam_type: str
    is_elective: bool

    class Config:
        from_attributes = True


class CurriculumPlanResponse(BaseModel):
    id: Union[UUID, str]
    faculty_id: Union[UUID, str]
    name: str
    course: int
    study_form: str
    admission_year: int
    total_credits: int
    status: str
    subjects: List[CurriculumSubjectResponse] = []

    class Config:
        from_attributes = True


class SyllabusTopicResponse(BaseModel):
    id: Union[UUID, str]
    week_number: int
    topic_tg: str
    topic_ru: Optional[str] = None
    lesson_kind: str
    hours: int
    sort_order: int

    class Config:
        from_attributes = True


class SyllabusResponse(BaseModel):
    id: Union[UUID, str]
    title: Optional[str] = None
    teacher_id: Optional[Union[UUID, str]] = None
    subject_id: Optional[Union[UUID, str]] = None
    group_id: Optional[Union[UUID, str]] = None
    status: str
    objectives: Optional[str] = None
    description: Optional[str] = None
    section_general: Optional[dict] = None
    section_iii_description: Optional[dict] = None
    section_v_content: Optional[dict] = None
    section_ix_literature: Optional[dict] = None
    topics: List[SyllabusTopicResponse] = []

    class Config:
        from_attributes = True
