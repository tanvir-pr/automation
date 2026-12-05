"""shop and customer geo address fields

Revision ID: r8s9t0u1v2w3
Revises: q7r8s9t0u1v2
Create Date: 2026-12-08
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r8s9t0u1v2w3"
down_revision: Union[str, Sequence[str], None] = "q7r8s9t0u1v2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("shops", sa.Column("division", sa.String(length=80), nullable=True))
    op.add_column("shops", sa.Column("district", sa.String(length=80), nullable=True))
    op.add_column("shops", sa.Column("upazila", sa.String(length=80), nullable=True))
    op.add_column("shops", sa.Column("union_name", sa.String(length=120), nullable=True))
    op.add_column("customers", sa.Column("division", sa.String(length=80), nullable=True))
    op.add_column("customers", sa.Column("district", sa.String(length=80), nullable=True))
    op.add_column("customers", sa.Column("upazila", sa.String(length=80), nullable=True))


def downgrade() -> None:
    op.drop_column("customers", "upazila")
    op.drop_column("customers", "district")
    op.drop_column("customers", "division")
    op.drop_column("shops", "union_name")
    op.drop_column("shops", "upazila")
    op.drop_column("shops", "district")
    op.drop_column("shops", "division")
