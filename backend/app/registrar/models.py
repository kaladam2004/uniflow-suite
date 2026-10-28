from datetime import datetime, date
from typing import Optional, List
from uuid import UUID, uuid4
from decimal import Decimal

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
    Integer,
    SmallInteger,
    Numeric,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB
from sqlalchemy.orm import relationship, Mapped, mapped_column
from app.core.db import Base
from app.auth.models import Profile


class Student(Base):
    __tablename__ = "students"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="CASCADE"), unique=True)
    student_id_number: Mapped[str] = mapped_column(String, unique=True, index=True)
    group_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.groups.id", ondelete="RESTRICT"), index=True)
    faculty_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.faculties.id", ondelete="RESTRICT"), index=True)
    department_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.departments.id", ondelete="SET NULL"))
    course: Mapped[int] = mapped_column(SmallInteger)
    study_form: Mapped[str] = mapped_column(String, default="full_time")
    funding_type: Mapped[str] = mapped_column(String, default="contract")
    admission_year: Mapped[int] = mapped_column(SmallInteger)
    status: Mapped[str] = mapped_column(String, default="active")
    birth_date: Mapped[Optional[date]] = mapped_column(Date)
    passport_number: Mapped[Optional[str]] = mapped_column(String)
    citizenship: Mapped[Optional[str]] = mapped_column(String)
    address: Mapped[Optional[str]] = mapped_column(Text)
    specialty: Mapped[Optional[str]] = mapped_column(String)
    education_level: Mapped[Optional[str]] = mapped_column(String)
    graduation_year: Mapped[Optional[int]] = mapped_column(SmallInteger)
    pin: Mapped[Optional[str]] = mapped_column(String)
    gender: Mapped[Optional[str]] = mapped_column(String)
    social_category: Mapped[Optional[str]] = mapped_column(String, default="none")
    gpa: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), default=0.0)
    total_credits: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 1), default=0.0)
    total_credits_earned: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    residence_country: Mapped[Optional[str]] = mapped_column(String, default="TJ")
    residence_region: Mapped[Optional[str]] = mapped_column(String)
    residence_district: Mapped[Optional[str]] = mapped_column(String)
    residence_city_village: Mapped[Optional[str]] = mapped_column(String)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    profile: Mapped[Optional["Profile"]] = relationship(
        "Profile",
        primaryjoin="foreign(Student.user_id) == Profile.user_id",
        uselist=False,
    )


class ArchiveRecord(Base):
    __tablename__ = "archive_records"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="RESTRICT"), index=True)
    archive_type: Mapped[Optional[str]] = mapped_column(String)
    archive_number: Mapped[Optional[str]] = mapped_column(String)
    archived_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    archived_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    storage_location: Mapped[Optional[str]] = mapped_column(String)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)

    student: Mapped["Student"] = relationship("Student")


from app.student_intake.models import StudentIntakeRequest
