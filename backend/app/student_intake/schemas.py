from datetime import datetime, date
from typing import Optional, Union
from uuid import UUID
from pydantic import BaseModel, Field


class IntakeCreateRequest(BaseModel):
    group_id: UUID
    faculty_id: UUID
    department_id: Optional[UUID] = None
    course: int = Field(1, ge=1, le=6)
    study_form: str = "full_time"
    funding_type: str = "budget"
    admission_year: int
    education_level: str = "bachelor"
    specialty: Optional[str] = None


class IntakeCreateResponse(BaseModel):
    id: Union[UUID, str]
    token: Union[UUID, str]
    student_id_number: str


class IntakePublicContextResponse(BaseModel):
    student_id_number: str
    admission_year: int
    course: int
    specialty: Optional[str] = None
    group_name: Optional[str] = None
    faculty_name: Optional[str] = None


class IntakeSubmitRequest(BaseModel):
    token: UUID
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    email: str
    phone: Optional[str] = None
    birth_date: Optional[date] = None
    passport_number: Optional[str] = None
    address: Optional[str] = None
    citizenship: Optional[str] = "TJ"
    pin: Optional[str] = None
    gender: Optional[str] = None
    graduation_year: Optional[int] = None
    social_category: Optional[str] = "none"

    previous_institution_name: Optional[str] = None
    previous_institution_type: Optional[str] = None
    previous_graduation_year: Optional[int] = None
    previous_education_level: Optional[str] = None
    certificate_number: Optional[str] = None

    residence_country: Optional[str] = "TJ"
    residence_region: Optional[str] = None
    residence_district: Optional[str] = None
    residence_city_village: Optional[str] = None

    father_full_name: Optional[str] = None
    father_phone: Optional[str] = None
    father_occupation: Optional[str] = None
    father_workplace: Optional[str] = None
    father_status: Optional[str] = None

    mother_full_name: Optional[str] = None
    mother_phone: Optional[str] = None
    mother_occupation: Optional[str] = None
    mother_workplace: Optional[str] = None
    mother_status: Optional[str] = None

    family_size: Optional[int] = None
    birth_order: Optional[int] = None
    family_status: Optional[str] = None


class IntakeUploadRequest(BaseModel):
    token: UUID
    doc_type: str
    filename: Optional[str] = None
    mime_type: Optional[str] = None
    file_base64: str
