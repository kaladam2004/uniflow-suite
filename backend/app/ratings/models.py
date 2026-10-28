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
    SmallInteger,
    Numeric,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import relationship, Mapped, mapped_column
from app.core.db import Base


class RatingPeriod(Base):
    __tablename__ = "rating_periods"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    semester_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), index=True)
    kind: Mapped[str] = mapped_column(String)  # 'r1' or 'r2'
    status: Mapped[str] = mapped_column(String, default="draft")  # 'draft', 'active', 'closed'
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    activated_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    activated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    closed_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)


class Rating(Base):
    __tablename__ = "ratings"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="CASCADE"), index=True)
    subject_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.subjects.id", ondelete="CASCADE"), index=True)
    semester_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), index=True)
    group_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.groups.id", ondelete="CASCADE"), index=True)
    teacher_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String)  # 'r1', 'r2'
    score: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    locked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    locked_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)


class FinalResult(Base):
    __tablename__ = "final_results"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="CASCADE"), index=True)
    subject_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.subjects.id", ondelete="CASCADE"), index=True)
    semester_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), index=True)
    r1_score: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2))
    r2_score: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2))
    exam_score: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 2))
    final_score: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    letter_grade: Mapped[str] = mapped_column(String)
    numeric_grade: Mapped[Optional[int]] = mapped_column(SmallInteger)
    verbal_label: Mapped[Optional[str]] = mapped_column(String)
    is_passed: Mapped[bool] = mapped_column(Boolean, default=False)
    recalculated_count: Mapped[int] = mapped_column(SmallInteger, default=0)
    recalculated_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    recalculated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)


class NbRecord(Base):
    __tablename__ = "nb_records"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.students.id", ondelete="CASCADE"), index=True)
    subject_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("public.subjects.id", ondelete="CASCADE"), index=True)
    semester_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), index=True)
    absence_count: Mapped[int] = mapped_column(SmallInteger, default=0)
    total_lessons: Mapped[int] = mapped_column(SmallInteger, default=0)
    attendance_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=100.0)
    is_nb: Mapped[bool] = mapped_column(Boolean, default=False)
    nb_declared_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    nb_declared_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
