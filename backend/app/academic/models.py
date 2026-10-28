from datetime import datetime
from typing import Optional, List
from uuid import UUID, uuid4
from decimal import Decimal

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    SmallInteger,
    Numeric,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB, ARRAY
from sqlalchemy.orm import relationship, Mapped, mapped_column
from app.core.db import Base


class Faculty(Base):
    __tablename__ = "faculties"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    code: Mapped[str] = mapped_column(String, unique=True, index=True)
    name_tg: Mapped[str] = mapped_column(String)
    name_ru: Mapped[Optional[str]] = mapped_column(String)
    description: Mapped[Optional[str]] = mapped_column(Text)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    departments: Mapped[List["Department"]] = relationship("Department", back_populates="faculty")
    groups: Mapped[List["Group"]] = relationship("Group", back_populates="faculty")


class Department(Base):
    __tablename__ = "departments"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    faculty_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.faculties.id", ondelete="CASCADE"), index=True)
    code: Mapped[str] = mapped_column(String, index=True)
    name_tg: Mapped[str] = mapped_column(String)
    name_ru: Mapped[Optional[str]] = mapped_column(String)
    description: Mapped[Optional[str]] = mapped_column(Text)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    faculty: Mapped["Faculty"] = relationship("Faculty", back_populates="departments")
    subjects: Mapped[List["Subject"]] = relationship("Subject", back_populates="department")


class Group(Base):
    __tablename__ = "groups"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    faculty_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.faculties.id", ondelete="CASCADE"), index=True)
    department_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.departments.id", ondelete="SET NULL"))
    curator_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    code: Mapped[str] = mapped_column(String, index=True)
    name: Mapped[str] = mapped_column(String)
    course: Mapped[int] = mapped_column(SmallInteger)
    enrollment_year: Mapped[Optional[int]] = mapped_column(SmallInteger)
    shift: Mapped[str] = mapped_column(String, default="shift1")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    faculty: Mapped["Faculty"] = relationship("Faculty", back_populates="groups")


class Subject(Base):
    __tablename__ = "subjects"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    department_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.departments.id", ondelete="SET NULL"), index=True)
    code: Mapped[str] = mapped_column(String, unique=True, index=True)
    name_tg: Mapped[str] = mapped_column(String)
    name_ru: Mapped[Optional[str]] = mapped_column(String)
    description: Mapped[Optional[str]] = mapped_column(Text)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    department: Mapped[Optional["Department"]] = relationship("Department", back_populates="subjects")


class CurriculumPlan(Base):
    __tablename__ = "curriculum_plans"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    faculty_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.faculties.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String)
    course: Mapped[int] = mapped_column(SmallInteger)
    study_form: Mapped[str] = mapped_column(String, default="full_time")
    admission_year: Mapped[int] = mapped_column(SmallInteger)
    total_credits: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String, default="draft")
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    approved_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    subjects: Mapped[List["CurriculumSubject"]] = relationship("CurriculumSubject", back_populates="plan")


class CurriculumSubject(Base):
    __tablename__ = "curriculum_subjects"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    curriculum_plan_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.curriculum_plans.id", ondelete="CASCADE"), index=True)
    subject_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.subjects.id", ondelete="CASCADE"), index=True)
    semester_number: Mapped[int] = mapped_column(SmallInteger)
    credits: Mapped[Decimal] = mapped_column(Numeric(4, 1), default=3.0)
    lecture_hours: Mapped[int] = mapped_column(Integer, default=0)
    seminar_hours: Mapped[int] = mapped_column(Integer, default=0)
    lab_hours: Mapped[int] = mapped_column(Integer, default=0)
    srs_hours: Mapped[int] = mapped_column(Integer, default=0)
    total_hours: Mapped[int] = mapped_column(Integer, default=0)
    weeks: Mapped[Optional[int]] = mapped_column(Integer, default=16)
    exam_type: Mapped[str] = mapped_column(String, default="exam")
    is_elective: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    plan: Mapped["CurriculumPlan"] = relationship("CurriculumPlan", back_populates="subjects")
    subject: Mapped["Subject"] = relationship("Subject")


class Syllabus(Base):
    __tablename__ = "syllabi"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    teacher_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="CASCADE"))
    subject_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.subjects.id", ondelete="CASCADE"))
    group_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.groups.id", ondelete="CASCADE"))
    semester_id: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    title: Mapped[Optional[str]] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="draft")
    objectives: Mapped[Optional[str]] = mapped_column(Text)
    description: Mapped[Optional[str]] = mapped_column(Text)
    section_general: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_iii_description: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_v_content: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_vi_practice: Mapped[Optional[str]] = mapped_column(Text)
    section_vii_coursework: Mapped[Optional[str]] = mapped_column(Text)
    section_viii_lab: Mapped[Optional[str]] = mapped_column(Text)
    section_ix_literature: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_x_technical: Mapped[Optional[str]] = mapped_column(Text)
    section_xi_methodology: Mapped[Optional[str]] = mapped_column(Text)
    section_xii_independent: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_xiii_policy: Mapped[Optional[dict]] = mapped_column(JSONB)
    section_xiv_grading: Mapped[Optional[dict]] = mapped_column(JSONB)
    calendar_plan: Mapped[Optional[dict]] = mapped_column(JSONB)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    reviewed_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    review_notes: Mapped[Optional[str]] = mapped_column(Text)
    approved_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    topics: Mapped[List["SyllabusTopic"]] = relationship("SyllabusTopic", back_populates="syllabus", cascade="all, delete-orphan")


class SyllabusTopic(Base):
    __tablename__ = "syllabus_topics"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    syllabus_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.syllabi.id", ondelete="CASCADE"), index=True)
    week_number: Mapped[int] = mapped_column(SmallInteger)
    topic_tg: Mapped[str] = mapped_column(Text)
    topic_ru: Mapped[Optional[str]] = mapped_column(Text)
    lesson_kind: Mapped[str] = mapped_column(String, default="lecture")
    hours: Mapped[int] = mapped_column(SmallInteger, default=2)
    sort_order: Mapped[int] = mapped_column(SmallInteger, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    syllabus: Mapped["Syllabus"] = relationship("Syllabus", back_populates="topics")
