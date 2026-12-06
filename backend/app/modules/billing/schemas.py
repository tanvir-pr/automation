from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    name: str
    description: str | None
    monthly_fee_bdt: Decimal
    sms_included: int
    llm_requests_included: int
    sms_overage_rate_bdt: Decimal
    llm_overage_rate_bdt: Decimal
    entitlement_pos: bool
    entitlement_ai_chat: bool
    entitlement_rag: bool
    entitlement_mobile: bool
    entitlement_storefront: bool
    staff_max: int
    branches_max: int


class UsageSummaryLine(BaseModel):
    kind: str
    quantity: Decimal
    list_amount_bdt: Decimal
    billable_quantity: Decimal
    billable_amount_bdt: Decimal
    included: int


class FeatureFlags(BaseModel):
    pos: bool
    ai_chat: bool
    rag: bool
    sms: bool
    mobile: bool
    storefront: bool


class BillingOverview(BaseModel):
    shop_id: UUID
    shop_name: str
    status: str
    is_comped: bool
    free_until: datetime | None
    access_ends_at: datetime | None = None
    access_active: bool = True
    days_remaining: int | None = None
    features: FeatureFlags | None = None
    features_effective: FeatureFlags | None = None
    plan: PlanResponse | None
    billing_month: str
    usage: list[UsageSummaryLine]
    estimated_base_bdt: Decimal
    estimated_usage_bdt: Decimal
    estimated_total_bdt: Decimal
    open_invoice_id: UUID | None = None
    open_invoice_total_bdt: Decimal | None = None
    open_invoice_status: str | None = None
    open_invoice_due_date: date | None = None


class InvoiceLineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    quantity: Decimal
    unit_price_bdt: Decimal
    amount_bdt: Decimal
    kind: str | None


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    shop_id: UUID
    billing_month: str
    status: str
    subtotal_bdt: Decimal
    total_bdt: Decimal
    due_date: date | None
    paid_at: datetime | None
    notes: str | None
    lines: list[InvoiceLineResponse] = []


class CheckoutRequest(BaseModel):
    invoice_id: UUID
    gateway: str = Field(default="sslcommerz")


class CheckoutResponse(BaseModel):
    payment_order_id: UUID
    gateway: str
    amount_bdt: Decimal
    status: str
    # Sandbox stub URL — real SSLCommerz redirect later
    checkout_url: str
    message: str


class MarkPaidRequest(BaseModel):
    gateway_ref: str | None = None
