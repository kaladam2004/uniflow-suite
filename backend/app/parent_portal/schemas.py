from datetime import datetime
from typing import Optional, Union, List
from uuid import UUID
from pydantic import BaseModel


class ChildSummaryResponse(BaseModel):
    student_id: Union[UUID, str]
    student_id_number: str
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    group_name: Optional[str] = None
    faculty_name: Optional[str] = None
    course: int
    study_form: str
    funding_type: str
    status: str
    is_primary: bool


class ChildGradeResponse(BaseModel):
    subject_id: Union[UUID, str]
    subject_name: str
    semester_id: Union[UUID, str]
    r1_score: Optional[float] = None
    r2_score: Optional[float] = None
    exam_score: Optional[float] = None
    final_score: Optional[float] = None
    letter_grade: Optional[str] = None
    verbal_label: Optional[str] = None
    is_passed: Optional[bool] = None


class ChildAttendanceResponse(BaseModel):
    subject_id: Union[UUID, str]
    subject_name: str
    total_lessons: int
    absence_count: int
    attendance_pct: float
    is_nb: bool


class ChildContractResponse(BaseModel):
    contract_id: Union[UUID, str]
    contract_number: str
    academic_year: str
    total_amount: float
    paid_amount: float
    remaining_balance: float
    status: str
