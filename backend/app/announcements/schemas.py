from __future__ import annotations
import uuid
from datetime import datetime
from typing import Optional, List, Union
from pydantic import BaseModel, ConfigDict


class AnnouncementCreate(BaseModel):
    title: str
    body: str
    audience: str = "all"
    faculty_id: Optional[Union[uuid.UUID, str]] = None
    group_id: Optional[Union[uuid.UUID, str]] = None
    target_role: Optional[str] = None
    category: str = "general"
    priority: str = "normal"
    is_pinned: bool = False
    requires_ack: bool = False
    expires_at: Optional[datetime] = None


class AnnouncementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    author_id: Union[uuid.UUID, str]
    title: str
    body: str
    audience: str
    faculty_id: Optional[Union[uuid.UUID, str]] = None
    group_id: Optional[Union[uuid.UUID, str]] = None
    target_role: Optional[str] = None
    category: str
    priority: str
    is_published: bool
    is_pinned: bool
    requires_ack: bool
    published_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    created_at: datetime

    author_name: Optional[str] = None
    is_read: Optional[bool] = False
    is_acknowledged: Optional[bool] = False
