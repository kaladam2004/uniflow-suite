from __future__ import annotations
import uuid
from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, ConfigDict


class DormitoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    name: str
    code: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    gender: str
    floors: int
    total_rooms: int
    rooms_2_bed: int
    rooms_4_bed: int
    is_active: bool


class DormRoomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    dormitory_id: Union[uuid.UUID, str]
    room_number: str
    floor: Optional[int] = None
    capacity: int
    gender: str
    notes: Optional[str] = None


class DormBedResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    room_id: Union[uuid.UUID, str]
    bed_number: str
    status: str


class DormApplicationCreate(BaseModel):
    student_id: Union[uuid.UUID, str]
    preferred_room_type: Optional[int] = 2
    phone: Optional[str] = None
    desired_start_date: Optional[date] = None
    reason: Optional[str] = None
    documents: Optional[Dict[str, Any]] = None


class DormApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    student_id: Union[uuid.UUID, str]
    status: str
    priority_score: Decimal
    preferred_room_type: Optional[int] = None
    phone: Optional[str] = None
    desired_start_date: Optional[date] = None
    reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    student_name: Optional[str] = None


class DormPriorityScoreRequest(BaseModel):
    application_ids: Optional[List[Union[uuid.UUID, str]]] = None


class DormPriorityScoreResponse(BaseModel):
    status: str
    policy_ready: bool
    scored: int
    message: Optional[str] = None
    policy_version: Optional[int] = None
    engine_version: Optional[str] = None
    geospatial: Optional[Dict[str, Any]] = None
    fairness: Optional[Dict[str, Any]] = None


class DormAllocationCreate(BaseModel):
    application_id: Union[uuid.UUID, str]
    student_id: Union[uuid.UUID, str]
    bed_id: Union[uuid.UUID, str]
    start_date: date
    end_date: Optional[date] = None
    notes: Optional[str] = None
