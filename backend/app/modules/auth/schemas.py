from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.enums import BusinessType, ShopStatus, UserRole


def _strong_password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not any(c.isalpha() for c in v):
        raise ValueError("Password must include a letter")
    if not any(c.isdigit() for c in v):
        raise ValueError("Password must include a number")
    return v


class SignupShopRequest(BaseModel):
    shop_name: str = Field(min_length=1, max_length=160)
    shop_slug: str | None = Field(default=None, min_length=2, max_length=80)
    owner_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)
    division: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    upazila: str | None = Field(default=None, max_length=80)
    union_name: str | None = Field(default=None, max_length=120)
    business_type: BusinessType = BusinessType.grocery

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _strong_password(v)


class BusinessTypeChangeApplyRequest(BaseModel):
    requested_type: BusinessType
    reason: str = Field(min_length=10, max_length=1000)


class BusinessTypeChangeRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    shop_id: UUID
    current_type: BusinessType
    requested_type: BusinessType
    reason: str
    status: str
    admin_note: str | None = None
    created_at: datetime
    reviewed_at: datetime | None = None


class UpdateShopProfileRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)
    division: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    upazila: str | None = Field(default=None, max_length=80)
    union_name: str | None = Field(default=None, max_length=120)
    logo_url: str | None = Field(default=None, max_length=400_000)
    clear_logo: bool = False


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
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _strong_password(v)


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
    business_type: BusinessType = BusinessType.grocery
    phone: str | None = None
    address: str | None = None
    division: str | None = None
    district: str | None = None
    upazila: str | None = None
    union_name: str | None = None
    logo_url: str | None = None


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
