"""add stationery business type

Revision ID: p6q7r8s9t0u1
Revises: o5p6q7r8s9t0
Create Date: 2026-12-07
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "p6q7r8s9t0u1"
down_revision: Union[str, Sequence[str], None] = "o5p6q7r8s9t0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # PostgreSQL enum — ADD VALUE cannot run inside a transaction block on older PG;
    # Neon/PG 15+ accepts IF NOT EXISTS.
    op.execute("ALTER TYPE business_type ADD VALUE IF NOT EXISTS 'stationery'")


def downgrade() -> None:
    # Enum value removal is unsafe with existing rows — leave in place.
    pass
