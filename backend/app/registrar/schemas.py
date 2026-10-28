from typing import Optional, List, Union
from uuid import UUID
from datetime import datetime, date
from decimal import Decimal
from pydantic import BaseModel, EmailStr, Field


class CreateStudentRequest(BaseModel):
    email: EmailStr
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    phone: Optional[str] = None
    student_id_number: str
    group_id: UUID
    faculty_id: UUID
    department_id: Optional[UUID] = None
    course: int = Field(ge=1, le=6)
    study_form: str = "full_time"
    funding_type: str = "contract"
    admission_year: int
    birth_date: Optional[date] = None
    passport_number: Optional[str] = None
    address: Optional[str] = None
    citizenship: Optional[str] = "TJ"
    pin: Optional[str] = None
    specialty: Optional[str] = None
    education_level: Optional[str] = "bachelor"
    gender: Optional[str] = None
    social_category: Optional[str] = "none"
    residence_country: Optional[str] = "TJ"
    residence_region: Optional[str] = None
    residence_district: Optional[str] = None
    residence_city_village: Optional[str] = None


class CreatedStudentResponse(BaseModel):
    user_id: str
    student_id: str
    email: str
    temp_password: str
    message: str = "Донишҷӯ бо муваффақият сабти ном шуд"


class StudentResponse(BaseModel):
    id: Union[UUID, str]
    user_id: Union[UUID, str]
    student_id_number: str
    group_id: Union[UUID, str]
    faculty_id: Union[UUID, str]
    course: int
    study_form: str
    funding_type: str
    admission_year: int
    status: str
    gpa: Optional[float] = 0.0
    total_credits: Optional[float] = 0.0
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None

    class Config:
        from_attributes = True


class UpdateStudentStatusRequest(BaseModel):
    status: str = Field(description="active, expelled, graduated, academic_leave, transferred")
    notes: Optional[str] = None


class ArchiveRecordResponse(BaseModel):
    id: Union[UUID, str]
    student_id: Union[UUID, str]
    archive_type: Optional[str] = None
    archive_number: Optional[str] = None
    archived_at: datetime
    notes: Optional[str] = None
    student_id_number: Optional[str] = None

    class Config:
        from_attributes = True


class IntakeRequestReview(BaseModel):
    status: str = Field(description="approved, rejected")
    review_notes: Optional[str] = None
    group_id: Optional[UUID] = None


class IntakeRequestResponse(BaseModel):
    id: Union[UUID, str]
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    email: str
    phone: Optional[str] = None
    faculty_id: Union[UUID, str]
    course: int
    study_form: str
    funding_type: str
    status: str
    review_notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
