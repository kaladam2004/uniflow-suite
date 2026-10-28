from datetime import datetime
from typing import Optional, List, Any
from uuid import UUID, uuid4
from sqlalchemy import String, Text, Integer, BigInteger, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base


class DataExportJob(Base):
    __tablename__ = "data_export_jobs"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    dataset_keys: Mapped[Any] = mapped_column(JSONB)
    mode: Mapped[str] = mapped_column(Text, default="manual")  # 'manual', 'scheduled'
    format: Mapped[str] = mapped_column(Text, default="csv")   # 'csv', 'json', 'xlsx'
    filters: Mapped[Optional[Any]] = mapped_column(JSONB)
    row_count: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    size_bytes: Mapped[Optional[int]] = mapped_column(BigInteger, default=0)
    status: Mapped[str] = mapped_column(Text, default="pending")  # 'pending', 'processing', 'completed', 'failed'
    storage_path: Mapped[Optional[str]] = mapped_column(Text)
    requested_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    download_count: Mapped[int] = mapped_column(Integer, default=0)


class DataExportSchedule(Base):
    __tablename__ = "data_export_schedules"
    __table_args__ = {"schema": "public"}

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    dataset_keys: Mapped[Any] = mapped_column(JSONB)
    format: Mapped[str] = mapped_column(Text, default="csv")
    frequency: Mapped[str] = mapped_column(Text, default="daily")  # 'daily', 'weekly', 'monthly'
    next_run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_run_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[Optional[UUID]] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
