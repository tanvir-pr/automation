from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import BusinessType


class ShopFeatures(BaseModel):
    pos: bool = True
    ai_chat: bool = True
    rag: bool = True
    sms: bool = True
    mobile: bool = False
    storefront: bool = False


class PlatformShopRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    status: str
    business_type: BusinessType = BusinessType.grocery
    is_comped: bool
    free_until: datetime | None
    access_ends_at: datetime | None = None
    access_active: bool = True
    days_remaining: int | None = None
    features: ShopFeatures
    features_effective: ShopFeatures
    billing_email: str | None
    phone: str | None
    plan_id: UUID | None
    plan_code: str | None = None
    plan_name: str | None = None
    created_at: datetime
    open_invoice_total_bdt: Decimal | None = None


class SetBusinessTypeRequest(BaseModel):
    business_type: BusinessType
    admin_note: str | None = Field(default=None, max_length=1000)


class ReviewBusinessTypeRequest(BaseModel):
    approve: bool
    admin_note: str | None = Field(default=None, max_length=1000)


class BusinessTypeChangeRequestRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    shop_id: UUID
    shop_name: str
    shop_slug: str
    current_type: BusinessType
    requested_type: BusinessType
    reason: str
    status: str
    admin_note: str | None = None
    created_at: datetime
    reviewed_at: datetime | None = None


class GrantFreeRequest(BaseModel):
    free_forever: bool = False
    free_until: datetime | None = None
    is_comped: bool = True


class ExtendAccessRequest(BaseModel):
    days: int = Field(ge=1, le=3650, default=30)


class SetFeaturesRequest(BaseModel):
    pos: bool | None = None
    ai_chat: bool | None = None
    rag: bool | None = None
    sms: bool | None = None
    mobile: bool | None = None
    storefront: bool | None = None


class SetPlanRequest(BaseModel):
    plan_code: str


class SetStatusRequest(BaseModel):
    status: str = Field(pattern=r"^(trial|active|free|past_due|suspended)$")


class PlatformStats(BaseModel):
    shops_total: int
    shops_active: int
    shops_trial: int
    shops_suspended: int
    shops_comped: int
    open_invoices: int
    open_invoice_total_bdt: Decimal


class CreatePlatformAdminHint(BaseModel):
    email: EmailStr
    note: str = "Add this email to PLATFORM_ADMIN_EMAILS env var"
