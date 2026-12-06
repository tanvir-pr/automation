"""shop business_type for vertical UI profiles

Revision ID: j0k1l2m3n4o5
Revises: i9j0k1l2m3n4
Create Date: 2026-12-07
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "j0k1l2m3n4o5"
down_revision: Union[str, Sequence[str], None] = "i9j0k1l2m3n4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

BUSINESS_TYPES = (
    "grocery",
    "pharmacy",
    "wholesale",
    "clothing",
    "footwear",
    "electronics",
    "hardware",
    "fcommerce",
    "agro",
)


def upgrade() -> None:
    business_type = sa.Enum(*BUSINESS_TYPES, name="business_type")
    business_type.create(op.get_bind(), checkfirst=True)
    op.add_column(
        "shops",
        sa.Column(
            "business_type",
            business_type,
            nullable=False,
            server_default="grocery",
        ),
    )
    op.create_index("ix_shops_business_type", "shops", ["business_type"])


def downgrade() -> None:
    op.drop_index("ix_shops_business_type", table_name="shops")
    op.drop_column("shops", "business_type")
    sa.Enum(name="business_type").drop(op.get_bind(), checkfirst=True)
