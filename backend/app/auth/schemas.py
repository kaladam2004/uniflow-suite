from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    active_role: Optional[str] = None


class UserProfileResponse(BaseModel):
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

    class Config:
        from_attributes = True


class UserRoleResponse(BaseModel):
    id: str
    role: str
    faculty_id: Optional[str] = None
    department_id: Optional[str] = None
    group_id: Optional[str] = None

    class Config:
        from_attributes = True


class UserInfo(BaseModel):
    id: str
    email: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserInfo
    profile: Optional[UserProfileResponse] = None
    roles: List[UserRoleResponse] = []
    active_role: Optional[str] = None


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6)


class AuthMeResponse(BaseModel):
    user: UserInfo
    profile: Optional[UserProfileResponse] = None
    roles: List[UserRoleResponse] = []
    primary_role: Optional[str] = None
    active_role: Optional[str] = None


class SwitchRoleRequest(BaseModel):
    role: str


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None

