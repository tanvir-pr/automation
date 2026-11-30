"""plans, subscriptions, usage, invoices, payment orders

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-12-06
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "f6a7b8c9d0e1"
down_revision: Union[str, Sequence[str], None] = "e5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    usage_kind = postgresql.ENUM("sms", "llm", "other", name="usage_kind", create_type=False)
    invoice_status = postgresql.ENUM(
        "draft", "open", "paid", "void", "past_due", name="invoice_status", create_type=False
    )
    payment_order_status = postgresql.ENUM(
        "pending", "paid", "failed", "cancelled", name="payment_order_status", create_type=False
    )
    usage_kind.create(op.get_bind(), checkfirst=True)
    invoice_status.create(op.get_bind(), checkfirst=True)
    payment_order_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "plans",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("code", sa.String(40), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("monthly_fee_bdt", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("sms_included", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("llm_requests_included", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("sms_overage_rate_bdt", sa.Numeric(10, 4), nullable=False, server_default="0"),
        sa.Column("llm_overage_rate_bdt", sa.Numeric(10, 4), nullable=False, server_default="0"),
        sa.Column("entitlement_pos", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("entitlement_ai_chat", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("entitlement_rag", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("entitlement_mobile", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("entitlement_storefront", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("staff_max", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("branches_max", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("code", name="uq_plans_code"),
    )
    op.create_index("ix_plans_code", "plans", ["code"])

    # Seed default plans
    op.execute(
        """
        INSERT INTO plans (
          id, code, name, description, monthly_fee_bdt,
          sms_included, llm_requests_included, sms_overage_rate_bdt, llm_overage_rate_bdt,
          entitlement_pos, entitlement_ai_chat, entitlement_rag, entitlement_mobile, entitlement_storefront,
          staff_max, branches_max, is_active
        ) VALUES
        ('11111111-1111-4111-8111-111111111101', 'basic', 'Basic', 'POS web core',
          499, 0, 0, 0.50, 0.20, true, false, false, false, false, 5, 1, true),
        ('11111111-1111-4111-8111-111111111102', 'pro', 'Pro', 'POS + AI chat/RAG',
          999, 50, 500, 0.45, 0.15, true, true, true, true, false, 15, 2, true),
        ('11111111-1111-4111-8111-111111111103', 'business', 'Business', 'Multi-branch + storefront',
          1999, 200, 2000, 0.40, 0.10, true, true, true, true, true, 50, 10, true)
        ON CONFLICT (id) DO NOTHING
        """
    )

    op.add_column("shops", sa.Column("is_comped", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.create_foreign_key("fk_shops_plan_id_plans", "shops", "plans", ["plan_id"], ["id"], ondelete="SET NULL")
    op.create_index("ix_shops_plan_id", "shops", ["plan_id"])

    op.create_table(
        "subscriptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("plans.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("current_period_start", sa.Date(), nullable=False),
        sa.Column("current_period_end", sa.Date(), nullable=False),
        sa.Column("cancel_at_period_end", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_subscriptions_shop_id", "subscriptions", ["shop_id"])
    op.create_index("ix_subscriptions_plan_id", "subscriptions", ["plan_id"])
    op.create_index("ix_subscriptions_status", "subscriptions", ["status"])

    op.create_table(
        "usage_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "kind",
            postgresql.ENUM("sms", "llm", "other", name="usage_kind", create_type=False),
            nullable=False,
        ),
        sa.Column("quantity", sa.Numeric(14, 4), nullable=False, server_default="1"),
        sa.Column("unit_cost_bdt", sa.Numeric(12, 4), nullable=False, server_default="0"),
        sa.Column("amount_bdt", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("billing_month", sa.String(7), nullable=False),
        sa.Column("meta", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_usage_events_shop_id", "usage_events", ["shop_id"])
    op.create_index("ix_usage_events_kind", "usage_events", ["kind"])
    op.create_index("ix_usage_events_billing_month", "usage_events", ["billing_month"])

    op.create_table(
        "invoices",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("billing_month", sa.String(7), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM("draft", "open", "paid", "void", "past_due", name="invoice_status", create_type=False),
            nullable=False,
            server_default="draft",
        ),
        sa.Column("subtotal_bdt", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("total_bdt", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("shop_id", "billing_month", name="uq_invoice_shop_month"),
    )
    op.create_index("ix_invoices_shop_id", "invoices", ["shop_id"])
    op.create_index("ix_invoices_billing_month", "invoices", ["billing_month"])
    op.create_index("ix_invoices_status", "invoices", ["status"])

    op.create_table(
        "invoice_lines",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("description", sa.String(255), nullable=False),
        sa.Column("quantity", sa.Numeric(14, 4), nullable=False, server_default="1"),
        sa.Column("unit_price_bdt", sa.Numeric(12, 4), nullable=False, server_default="0"),
        sa.Column("amount_bdt", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("kind", sa.String(40), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_invoice_lines_invoice_id", "invoice_lines", ["invoice_id"])

    op.create_table(
        "payment_orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("invoices.id", ondelete="SET NULL"), nullable=True),
        sa.Column("amount_bdt", sa.Numeric(14, 2), nullable=False),
        sa.Column("gateway", sa.String(40), nullable=False, server_default="sslcommerz"),
        sa.Column("gateway_ref", sa.String(120), nullable=True),
        sa.Column(
            "status",
            postgresql.ENUM(
                "pending", "paid", "failed", "cancelled", name="payment_order_status", create_type=False
            ),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("raw_callback", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_payment_orders_shop_id", "payment_orders", ["shop_id"])
    op.create_index("ix_payment_orders_invoice_id", "payment_orders", ["invoice_id"])
    op.create_index("ix_payment_orders_gateway_ref", "payment_orders", ["gateway_ref"])
    op.create_index("ix_payment_orders_status", "payment_orders", ["status"])

    # Attach default basic plan to existing shops
    op.execute(
        """
        UPDATE shops
        SET plan_id = '11111111-1111-4111-8111-111111111101'
        WHERE plan_id IS NULL
        """
    )


def downgrade() -> None:
    op.drop_table("payment_orders")
    op.drop_table("invoice_lines")
    op.drop_table("invoices")
    op.drop_table("usage_events")
    op.drop_table("subscriptions")
    op.drop_index("ix_shops_plan_id", table_name="shops")
    op.drop_constraint("fk_shops_plan_id_plans", "shops", type_="foreignkey")
    op.drop_column("shops", "is_comped")
    op.drop_table("plans")
    op.execute("DROP TYPE IF EXISTS payment_order_status")
    op.execute("DROP TYPE IF EXISTS invoice_status")
    op.execute("DROP TYPE IF EXISTS usage_kind")
