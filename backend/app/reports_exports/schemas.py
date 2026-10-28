from datetime import datetime
from typing import Optional, List, Union, Any
from uuid import UUID
from pydantic import BaseModel, Field


class CreateExportJobRequest(BaseModel):
    dataset_keys: List[str] = Field(..., min_length=1)
    format: str = Field("csv", pattern="^(csv|json|xlsx)$")
    filters: Optional[dict] = None


class DataExportJobResponse(BaseModel):
    id: Union[UUID, str]
    dataset_keys: Any
    mode: str
    format: str
    row_count: Optional[int] = 0
    size_bytes: Optional[int] = 0
    status: str
    storage_path: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    download_count: int = 0

    class Config:
        from_attributes = True


class CreateScheduleRequest(BaseModel):
    dataset_keys: List[str] = Field(..., min_length=1)
    format: str = Field("csv", pattern="^(csv|json|xlsx)$")
    frequency: str = Field("daily", pattern="^(daily|weekly|monthly)$")


class DataExportScheduleResponse(BaseModel):
    id: Union[UUID, str]
    dataset_keys: Any
    format: str
    frequency: str
    next_run_at: datetime
    last_run_at: Optional[datetime] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True
