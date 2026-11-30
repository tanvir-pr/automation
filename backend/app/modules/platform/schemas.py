from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class PlatformShopRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    status: str
    is_comped: bool
    free_until: datetime | None
    billing_email: str | None
    phone: str | None
    plan_id: UUID | None
    plan_code: str | None = None
    plan_name: str | None = None
    created_at: datetime
    open_invoice_total_bdt: Decimal | None = None


class GrantFreeRequest(BaseModel):
    free_forever: bool = False
    free_until: datetime | None = None
    is_comped: bool = True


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
