from datetime import datetime
from typing import Optional, Union
from uuid import UUID
from pydantic import BaseModel


class NotificationResponse(BaseModel):
    id: Union[UUID, str]
    user_id: Union[UUID, str]
    title: str
    body: str
    type: str
    entity_type: Optional[str] = None
    entity_id: Optional[Union[UUID, str]] = None
    status: str
    read_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationCreate(BaseModel):
    user_id: UUID
    title: str
    body: str
    type: str = "system"
    entity_type: Optional[str] = None
    entity_id: Optional[UUID] = None


class UnreadCountResponse(BaseModel):
    unread_count: int
