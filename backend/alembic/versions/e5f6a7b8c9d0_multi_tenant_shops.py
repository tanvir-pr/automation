"""multi-tenant shops + shop_id backfill

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-06
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "e5f6a7b8c9d0"
down_revision: Union[str, Sequence[str], None] = "d4e5f6a7b8c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEFAULT_SHOP_ID = "00000000-0000-4000-8000-000000000001"

SHOP_TABLES = [
    "users",
    "branches",
    "products",
    "product_variants",
    "batches",
    "customers",
    "sales",
    "payments",
    "returns",
    "shifts",
    "cash_closings",
    "suppliers",
    "purchase_invoices",
    "stock_movements",
    "stock_counts",
    "vans",
    "deliveries",
    "agent_actions",
    "automation_settings",
    "receipt_logs",
    "sms_logs",
    "email_logs",
    "sync_logs",
    "knowledge_chunks",
    "commission_rules",
    "commission_entries",
]


def upgrade() -> None:
    shop_status = postgresql.ENUM(
        "trial",
        "active",
        "free",
        "past_due",
        "suspended",
        name="shop_status",
        create_type=False,
    )
    shop_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "shops",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("slug", sa.String(80), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM(
                "trial",
                "active",
                "free",
                "past_due",
                "suspended",
                name="shop_status",
                create_type=False,
            ),
            nullable=False,
            server_default="trial",
        ),
        sa.Column("plan_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("trial_ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("free_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("billing_email", sa.String(255), nullable=True),
        sa.Column("phone", sa.String(30), nullable=True),
        sa.Column("logo_url", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.UniqueConstraint("slug", name="uq_shops_slug"),
    )
    op.create_index("ix_shops_slug", "shops", ["slug"])
    op.create_index("ix_shops_status", "shops", ["status"])

    op.execute(
        f"""
        INSERT INTO shops (id, name, slug, status, billing_email)
        VALUES (
            '{DEFAULT_SHOP_ID}'::uuid,
            'Default Shop',
            'default',
            'active',
            'owner@example.com'
        )
        ON CONFLICT (id) DO NOTHING
        """
    )

    op.create_table(
        "staff_invites",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="staff"),
        sa.Column("token", sa.String(64), nullable=False),
        sa.Column("invited_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("name", sa.String(120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("token", name="uq_staff_invites_token"),
    )
    op.create_index("ix_staff_invites_shop_id", "staff_invites", ["shop_id"])
    op.create_index("ix_staff_invites_email", "staff_invites", ["email"])
    op.create_index("ix_staff_invites_token", "staff_invites", ["token"])

    for table in SHOP_TABLES:
        op.add_column(table, sa.Column("shop_id", postgresql.UUID(as_uuid=True), nullable=True))
        op.execute(f"UPDATE {table} SET shop_id = '{DEFAULT_SHOP_ID}'::uuid")
        op.alter_column(table, "shop_id", nullable=False)
        op.create_foreign_key(
            f"fk_{table}_shop_id_shops",
            table,
            "shops",
            ["shop_id"],
            ["id"],
            ondelete="CASCADE",
        )
        op.create_index(f"ix_{table}_shop_id", table, ["shop_id"])

    # Per-shop uniqueness rewrites (names match live Neon indexes)
    op.drop_constraint("branches_code_key", "branches", type_="unique")
    op.create_unique_constraint("uq_branch_shop_code", "branches", ["shop_id", "code"])

    op.drop_index("ix_customers_phone", table_name="customers")
    op.drop_index("ix_customers_email", table_name="customers")
    op.create_unique_constraint("uq_customer_shop_phone", "customers", ["shop_id", "phone"])
    op.create_unique_constraint("uq_customer_shop_email", "customers", ["shop_id", "email"])
    op.create_index("ix_customers_phone", "customers", ["phone"])
    op.create_index("ix_customers_email", "customers", ["email"])

    op.drop_index("ix_product_variants_barcode", table_name="product_variants")
    op.create_unique_constraint("uq_variant_shop_barcode", "product_variants", ["shop_id", "barcode"])
    op.create_index("ix_product_variants_barcode", "product_variants", ["barcode"])

    op.drop_index("ix_sales_bill_no", table_name="sales")
    op.create_unique_constraint("uq_sale_shop_bill_no", "sales", ["shop_id", "bill_no"])
    op.create_index("ix_sales_bill_no", "sales", ["bill_no"])


def downgrade() -> None:
    op.drop_index("ix_sales_bill_no", table_name="sales")
    op.drop_constraint("uq_sale_shop_bill_no", "sales", type_="unique")
    op.create_index("ix_sales_bill_no", "sales", ["bill_no"], unique=True)

    op.drop_index("ix_product_variants_barcode", table_name="product_variants")
    op.drop_constraint("uq_variant_shop_barcode", "product_variants", type_="unique")
    op.create_index("ix_product_variants_barcode", "product_variants", ["barcode"], unique=True)

    op.drop_index("ix_customers_email", table_name="customers")
    op.drop_index("ix_customers_phone", table_name="customers")
    op.drop_constraint("uq_customer_shop_email", "customers", type_="unique")
    op.drop_constraint("uq_customer_shop_phone", "customers", type_="unique")
    op.create_index("ix_customers_email", "customers", ["email"], unique=True)
    op.create_index("ix_customers_phone", "customers", ["phone"], unique=True)

    op.drop_constraint("uq_branch_shop_code", "branches", type_="unique")
    op.create_unique_constraint("branches_code_key", "branches", ["code"])

    for table in reversed(SHOP_TABLES):
        op.drop_constraint(f"fk_{table}_shop_id_shops", table, type_="foreignkey")
        op.drop_index(f"ix_{table}_shop_id", table_name=table)
        op.drop_column(table, "shop_id")

    op.drop_index("ix_staff_invites_token", table_name="staff_invites")
    op.drop_index("ix_staff_invites_email", table_name="staff_invites")
    op.drop_index("ix_staff_invites_shop_id", table_name="staff_invites")
    op.drop_table("staff_invites")

    op.drop_index("ix_shops_status", table_name="shops")
    op.drop_index("ix_shops_slug", table_name="shops")
    op.drop_table("shops")

    op.execute(sa.text("DROP TYPE IF EXISTS shop_status"))
