"""shop access window + per-shop feature flags

Revision ID: g7h8i9j0k1l2
Revises: f6a7b8c9d0e1
Create Date: 2026-12-06
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "g7h8i9j0k1l2"
down_revision: Union[str, Sequence[str], None] = "f6a7b8c9d0e1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("shops", sa.Column("access_ends_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "shops",
        sa.Column("feature_pos", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.add_column(
        "shops",
        sa.Column("feature_ai_chat", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.add_column(
        "shops",
        sa.Column("feature_rag", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.add_column(
        "shops",
        sa.Column("feature_sms", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.add_column(
        "shops",
        sa.Column("feature_mobile", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column(
        "shops",
        sa.Column("feature_storefront", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    # Existing shops: 30 days from now if null; sync trial_ends_at when missing
    op.execute(
        """
        UPDATE shops
        SET access_ends_at = COALESCE(trial_ends_at, now() + interval '30 days'),
            feature_pos = true,
            feature_ai_chat = true,
            feature_rag = true,
            feature_sms = true
        WHERE access_ends_at IS NULL
        """
    )


def downgrade() -> None:
    op.drop_column("shops", "feature_storefront")
    op.drop_column("shops", "feature_mobile")
    op.drop_column("shops", "feature_sms")
    op.drop_column("shops", "feature_rag")
    op.drop_column("shops", "feature_ai_chat")
    op.drop_column("shops", "feature_pos")
    op.drop_column("shops", "access_ends_at")
