from datetime import datetime, date
from typing import Optional
from uuid import UUID, uuid4
from sqlalchemy import String, Text, Integer, Date, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base

# Postgres Enums
student_intake_status_enum = ENUM("cancelled", "confirmed", "pending", "submitted", name="student_intake_status", create_type=False)
study_form_enum = ENUM("distance", "evening", "full_time", "part_time", name="study_form", create_type=False)
funding_type_enum = ENUM("budget", "contract", "grant", name="funding_type", create_type=False)
education_level_enum = ENUM("bachelor", "master", "phd", "specialist", name="education_level", create_type=False)
social_category_enum = ENUM("disabled", "half_orphan", "none", "orphan", name="social_category", create_type=False)
prior_institution_type_enum = ENUM("college", "lyceum", "school", "university", name="prior_institution_type", create_type=False)
person_life_status_enum = ENUM("alive", "deceased", "unknown", name="person_life_status", create_type=False)
student_document_type_enum = ENUM("certificate", "graduation_certificate", "health_form38", "passport", "photo", "residence_certificate", name="student_document_type", create_type=False)
document_verification_status_enum = ENUM("pending", "rejected", "verified", name="document_verification_status", create_type=False)


class StudentIntakeRequest(Base):
    __tablename__ = "student_intake_requests"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    token: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), default=uuid4, unique=True, index=True)
    status: Mapped[str] = mapped_column(student_intake_status_enum, default="pending")
    student_id_number: Mapped[str] = mapped_column(Text, unique=True)
    group_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.groups.id", ondelete="CASCADE"))
    faculty_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.faculties.id", ondelete="CASCADE"))
    department_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.departments.id", ondelete="SET NULL"))
    course: Mapped[int] = mapped_column(Integer, default=1)
    study_form: Mapped[str] = mapped_column(study_form_enum, default="full_time")
    funding_type: Mapped[str] = mapped_column(funding_type_enum, default="budget")
    admission_year: Mapped[int] = mapped_column(Integer)
    education_level: Mapped[str] = mapped_column(education_level_enum, default="bachelor")
    specialty: Mapped[Optional[str]] = mapped_column(Text)

    # Student-submitted personal details
    email: Mapped[Optional[str]] = mapped_column(Text)
    first_name: Mapped[Optional[str]] = mapped_column(Text)
    last_name: Mapped[Optional[str]] = mapped_column(Text)
    middle_name: Mapped[Optional[str]] = mapped_column(Text)
    phone: Mapped[Optional[str]] = mapped_column(Text)
    birth_date: Mapped[Optional[date]] = mapped_column(Date)
    passport_number: Mapped[Optional[str]] = mapped_column(Text)
    address: Mapped[Optional[str]] = mapped_column(Text)
    citizenship: Mapped[Optional[str]] = mapped_column(Text, default="TJ")
    pin: Mapped[Optional[str]] = mapped_column(Text)
    gender: Mapped[Optional[str]] = mapped_column(Text)
    graduation_year: Mapped[Optional[int]] = mapped_column(Integer)
    social_category: Mapped[Optional[str]] = mapped_column(social_category_enum, default="none")

    # Education history
    previous_institution_name: Mapped[Optional[str]] = mapped_column(Text)
    previous_institution_type: Mapped[Optional[str]] = mapped_column(prior_institution_type_enum)
    previous_graduation_year: Mapped[Optional[int]] = mapped_column(Integer)
    previous_education_level: Mapped[Optional[str]] = mapped_column(Text)
    certificate_number: Mapped[Optional[str]] = mapped_column(Text)

    # Residence
    residence_country: Mapped[Optional[str]] = mapped_column(Text, default="TJ")
    residence_region: Mapped[Optional[str]] = mapped_column(Text)
    residence_district: Mapped[Optional[str]] = mapped_column(Text)
    residence_city_village: Mapped[Optional[str]] = mapped_column(Text)

    # Family info
    father_full_name: Mapped[Optional[str]] = mapped_column(Text)
    father_phone: Mapped[Optional[str]] = mapped_column(Text)
    father_occupation: Mapped[Optional[str]] = mapped_column(Text)
    father_workplace: Mapped[Optional[str]] = mapped_column(Text)
    father_status: Mapped[Optional[str]] = mapped_column(person_life_status_enum)
    mother_full_name: Mapped[Optional[str]] = mapped_column(Text)
    mother_phone: Mapped[Optional[str]] = mapped_column(Text)
    mother_occupation: Mapped[Optional[str]] = mapped_column(Text)
    mother_workplace: Mapped[Optional[str]] = mapped_column(Text)
    mother_status: Mapped[Optional[str]] = mapped_column(person_life_status_enum)
    family_size: Mapped[Optional[int]] = mapped_column(Integer)
    birth_order: Mapped[Optional[int]] = mapped_column(Integer)
    family_status: Mapped[Optional[str]] = mapped_column(Text)

    created_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    confirmed_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    confirmed_student_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="SET NULL"))


class StudentDocument(Base):
    __tablename__ = "student_documents"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="CASCADE"))
    intake_request_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.student_intake_requests.id", ondelete="CASCADE"))
    doc_type: Mapped[str] = mapped_column(student_document_type_enum)
    file_path: Mapped[str] = mapped_column(Text)
    original_filename: Mapped[Optional[str]] = mapped_column(Text)
    mime_type: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(document_verification_status_enum, default="pending")
    uploaded_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    verified_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)
