from typing import Optional, List
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field


class CreateUserRequest(BaseModel):
    email: EmailStr
    first_name: str
    last_name: str
    role: str
    faculty_id: Optional[UUID] = None
    department_id: Optional[UUID] = None
    group_id: Optional[UUID] = None


class CreatedUserResponse(BaseModel):
    user_id: str
    email: str
    temp_password: str
    message: str = "Корбар бо муваффақият сохта шуд"


class UpdateProfileRequest(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    locale: Optional[str] = None


class GrantRoleRequest(BaseModel):
    user_id: UUID
    role: str
    faculty_id: Optional[UUID] = None
    department_id: Optional[UUID] = None
    group_id: Optional[UUID] = None


class ProfileResponse(BaseModel):
    id: str
    user_id: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    locale: str = "tg"
    status: str = "active"
    must_change_password: bool = False
    last_login_at: Optional[datetime] = None
    roles: List[str] = []

    class Config:
        from_attributes = True
