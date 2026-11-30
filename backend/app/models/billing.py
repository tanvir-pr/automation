"""Plans, usage metering, monthly invoices, gateway payment orders."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import InvoiceStatus, PaymentOrderStatus, UsageKind
from app.models.mixins import ShopScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin


class Plan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "plans"

    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    # BDT monthly base fee (hybrid: base + usage)
    monthly_fee_bdt: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    sms_included: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    llm_requests_included: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sms_overage_rate_bdt: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False, default=0)
    llm_overage_rate_bdt: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False, default=0)
    entitlement_pos: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    entitlement_ai_chat: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    entitlement_rag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    entitlement_mobile: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    entitlement_storefront: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    staff_max: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    branches_max: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Subscription(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "subscriptions"

    plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("plans.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active", index=True)
    current_period_start: Mapped[date] = mapped_column(Date, nullable=False)
    current_period_end: Mapped[date] = mapped_column(Date, nullable=False)
    cancel_at_period_end: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    plan = relationship("Plan")


class UsageEvent(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "usage_events"

    kind: Mapped[UsageKind] = mapped_column(
        Enum(UsageKind, name="usage_kind", values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        index=True,
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False, default=1)
    unit_cost_bdt: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=0)
    amount_bdt: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    billing_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # YYYY-MM
    meta: Mapped[dict | None] = mapped_column(JSONB)


class Invoice(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "invoices"
    __table_args__ = (UniqueConstraint("shop_id", "billing_month", name="uq_invoice_shop_month"),)

    billing_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus, name="invoice_status", values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        default=InvoiceStatus.draft,
        index=True,
    )
    subtotal_bdt: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    total_bdt: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    due_date: Mapped[date | None] = mapped_column(Date)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)

    lines = relationship("InvoiceLine", back_populates="invoice", cascade="all, delete-orphan")


class InvoiceLine(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "invoice_lines"

    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False, default=1)
    unit_price_bdt: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False, default=0)
    amount_bdt: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    kind: Mapped[str | None] = mapped_column(String(40))

    invoice = relationship("Invoice", back_populates="lines")


class PaymentOrder(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "payment_orders"

    invoice_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="SET NULL"), index=True
    )
    amount_bdt: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    gateway: Mapped[str] = mapped_column(String(40), nullable=False, default="sslcommerz")
    gateway_ref: Mapped[str | None] = mapped_column(String(120), index=True)
    status: Mapped[PaymentOrderStatus] = mapped_column(
        Enum(
            PaymentOrderStatus,
            name="payment_order_status",
            values_callable=lambda x: [e.value for e in x],
        ),
        nullable=False,
        default=PaymentOrderStatus.pending,
        index=True,
    )
    raw_callback: Mapped[dict | None] = mapped_column(JSONB)
