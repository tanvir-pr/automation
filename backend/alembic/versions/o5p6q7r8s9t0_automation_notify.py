"""automation owner email + alert channel flags

Revision ID: o5p6q7r8s9t0
Revises: n4o5p6q7r8s9
Create Date: 2026-12-07
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "o5p6q7r8s9t0"
down_revision: Union[str, Sequence[str], None] = "n4o5p6q7r8s9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "automation_settings",
        sa.Column("owner_email", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "automation_settings",
        sa.Column(
            "alert_sms",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "automation_settings",
        sa.Column(
            "alert_email",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "automation_settings",
        sa.Column(
            "auto_daily_email",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "automation_settings",
        sa.Column(
            "auto_due_email",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )


def downgrade() -> None:
    op.drop_column("automation_settings", "auto_due_email")
    op.drop_column("automation_settings", "auto_daily_email")
    op.drop_column("automation_settings", "alert_email")
    op.drop_column("automation_settings", "alert_sms")
    op.drop_column("automation_settings", "owner_email")
