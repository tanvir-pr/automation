from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    phone: str = Field(min_length=5, max_length=30)
    email: str = Field(min_length=3, max_length=255)
    area: str | None = Field(default=None, max_length=120)
    division: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    upazila: str | None = Field(default=None, max_length=80)
    credit_limit: Decimal = Field(default=Decimal("0"), ge=0)
    opening_due: Decimal = Field(
        default=Decimal("0"),
        ge=0,
        description="Paper khata opening balance when migrating into Dokan",
    )
    offer_opt_in: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, v: str) -> str:
        return v.strip()


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    phone: str | None = Field(default=None, min_length=5, max_length=30)
    email: str | None = Field(default=None, min_length=3, max_length=255)
    area: str | None = Field(default=None, max_length=120)
    division: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    upazila: str | None = Field(default=None, max_length=80)
    credit_limit: Decimal | None = Field(default=None, ge=0)
    offer_opt_in: bool | None = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str | None) -> str | None:
        return v.strip().lower() if v else v

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, v: str | None) -> str | None:
        return v.strip() if v else v


class CustomerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    phone: str
    email: str
    area: str | None
    division: str | None = None
    district: str | None = None
    upazila: str | None = None
    credit_limit: Decimal
    offer_opt_in: bool
    loyalty_points: int = 0
    due_token: str | None = None
    created_at: datetime
    current_due: Decimal = Decimal("0")


class CustomerHistoryItem(BaseModel):
    sale_id: UUID
    bill_no: str
    total: Decimal
    created_at: datetime


class PartyLedgerEntry(BaseModel):
    id: UUID
    kind: str  # credit | collection
    label: str
    bill_no: str | None = None
    method: str | None = None
    amount: Decimal  # signed: + due up, − due down
    balance_after: Decimal
    created_at: datetime
    note: str | None = None


class CollectionCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    method: str = Field(default="cash")
    txn_id: str | None = None
    note: str | None = None


class DueReminderResponse(BaseModel):
    customer_id: UUID
    phone: str | None = None
    email: str | None = None
    due: Decimal
    sms_log_id: UUID | None = None
    sms_sent: bool = False
    email_sent: bool = False
    body: str


class CustomerNotifyRequest(BaseModel):
    channels: list[Literal["sms", "email", "whatsapp"]] = Field(
        default_factory=lambda: ["sms"]
    )
    kind: Literal["due", "custom"] = "due"
    message: str | None = Field(default=None, max_length=500)
    subject: str | None = Field(default=None, max_length=200)


class CustomerNotifyResponse(BaseModel):
    sms_sent: bool = False
    email_sent: bool = False
    wa_url: str | None = None
    detail: str


# ৳1000 purchase → 5 points; redeem 1 point = ৳1; minimum redeem 100
LOYALTY_POINTS_PER_1000 = 5
LOYALTY_MIN_REDEEM = 100
