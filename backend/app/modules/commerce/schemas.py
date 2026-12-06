from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CouponCreate(BaseModel):
    code: str = Field(min_length=2, max_length=40)
    discount_type: str = Field(pattern="^(percent|fixed)$")
    value: Decimal = Field(gt=0)
    min_bill: Decimal = Field(default=Decimal("0"), ge=0)
    max_discount: Decimal | None = Field(default=None, ge=0)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()


class CouponUpdate(BaseModel):
    discount_type: str | None = Field(default=None, pattern="^(percent|fixed)$")
    value: Decimal | None = Field(default=None, gt=0)
    min_bill: Decimal | None = Field(default=None, ge=0)
    max_discount: Decimal | None = Field(default=None, ge=0)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    is_active: bool | None = None


class CouponResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    discount_type: str
    value: Decimal
    min_bill: Decimal
    max_discount: Decimal | None
    starts_at: datetime | None
    ends_at: datetime | None
    usage_limit: int | None
    used_count: int
    is_active: bool
    created_at: datetime


class CouponPreview(BaseModel):
    code: str
    discount: Decimal
    discount_type: str
    value: Decimal


class QuoteItemCreate(BaseModel):
    variant_id: UUID
    qty: Decimal = Field(gt=0)
    unit_price: Decimal = Field(ge=0)
    discount: Decimal = Field(default=Decimal("0"), ge=0)


class QuotationCreate(BaseModel):
    items: list[QuoteItemCreate] = Field(min_length=1)
    customer_id: UUID | None = None
    customer_name: str | None = Field(default=None, max_length=160)
    discount: Decimal = Field(default=Decimal("0"), ge=0)
    note: str | None = None
    valid_until: datetime | None = None


class QuoteItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    variant_id: UUID
    qty: Decimal
    unit_price: Decimal
    discount: Decimal
    product_name: str | None = None
    variant_name: str | None = None


class QuotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    quote_no: str
    customer_id: UUID | None
    customer_name: str | None
    status: str
    subtotal: Decimal
    discount: Decimal
    total: Decimal
    note: str | None
    valid_until: datetime | None
    converted_sale_id: UUID | None
    created_at: datetime
    items: list[QuoteItemResponse] = []


class ConvertQuoteRequest(BaseModel):
    payments: list[dict]
    shift_id: UUID | None = None
    device_id: str | None = None
    coupon_code: str | None = None
