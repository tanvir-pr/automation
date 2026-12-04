from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import ShopStatus, UserRole


class SignupShopRequest(BaseModel):
    shop_name: str = Field(min_length=1, max_length=160)
    shop_slug: str | None = Field(default=None, min_length=2, max_length=80)
    owner_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    phone: str | None = Field(default=None, max_length=30)


class InviteStaffRequest(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    email: EmailStr
    role: UserRole = UserRole.staff


class InviteResponse(BaseModel):
    email: str
    role: UserRole
    token: str
    expires_at: datetime
    invite_url_hint: str


class AcceptInviteRequest(BaseModel):
    token: str = Field(min_length=10, max_length=64)
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ShopBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    status: ShopStatus


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: str
    role: UserRole
    is_active: bool
    branch_id: UUID | None
    shop_id: UUID
    created_at: datetime
    shop: ShopBrief | None = None
