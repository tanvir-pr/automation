"""business type change request applications

Revision ID: l2m3n4o5p6q7
Revises: k1l2m3n4o5p6
Create Date: 2026-12-07
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "l2m3n4o5p6q7"
down_revision: Union[str, Sequence[str], None] = "k1l2m3n4o5p6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    business_type = postgresql.ENUM(
        "grocery",
        "pharmacy",
        "wholesale",
        "clothing",
        "footwear",
        "electronics",
        "hardware",
        "fcommerce",
        "agro",
        name="business_type",
        create_type=False,
    )
    op.create_table(
        "business_type_change_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("requested_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("current_type", business_type, nullable=False),
        sa.Column("requested_type", business_type, nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("admin_note", sa.Text(), nullable=True),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_btcr_shop_id", "business_type_change_requests", ["shop_id"])
    op.create_index("ix_btcr_status", "business_type_change_requests", ["status"])


def downgrade() -> None:
    op.drop_index("ix_btcr_status", table_name="business_type_change_requests")
    op.drop_index("ix_btcr_shop_id", table_name="business_type_change_requests")
    op.drop_table("business_type_change_requests")
