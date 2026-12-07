"""money accounts, opening_balance payment type, bank method

Revision ID: q7r8s9t0u1v2
Revises: p6q7r8s9t0u1
Create Date: 2026-12-07
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "q7r8s9t0u1v2"
down_revision: Union[str, None] = "p6q7r8s9t0u1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE payment_type ADD VALUE IF NOT EXISTS 'opening_balance'")
    op.execute("ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'bank'")

    money_kind = postgresql.ENUM(
        "cash",
        "bkash",
        "nagad",
        "bank",
        name="money_account_kind",
        create_type=False,
    )
    money_kind.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "money_accounts",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("shop_id", sa.UUID(), nullable=False),
        sa.Column(
            "kind",
            postgresql.ENUM(
                "cash",
                "bkash",
                "nagad",
                "bank",
                name="money_account_kind",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("balance", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["shop_id"], ["shops.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("shop_id", "kind", name="uq_money_accounts_shop_kind"),
    )
    op.create_index("ix_money_accounts_shop_id", "money_accounts", ["shop_id"])
    op.create_index("ix_money_accounts_kind", "money_accounts", ["kind"])

    op.create_table(
        "money_ledger_entries",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("shop_id", sa.UUID(), nullable=False),
        sa.Column("account_id", sa.UUID(), nullable=False),
        sa.Column("delta", sa.Numeric(14, 2), nullable=False),
        sa.Column("balance_after", sa.Numeric(14, 2), nullable=False),
        sa.Column("ref_type", sa.String(length=40), nullable=False),
        sa.Column("ref_id", sa.UUID(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("user_id", sa.UUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["account_id"], ["money_accounts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["shop_id"], ["shops.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_money_ledger_entries_shop_id", "money_ledger_entries", ["shop_id"])
    op.create_index("ix_money_ledger_entries_account_id", "money_ledger_entries", ["account_id"])


def downgrade() -> None:
    op.drop_index("ix_money_ledger_entries_account_id", table_name="money_ledger_entries")
    op.drop_index("ix_money_ledger_entries_shop_id", table_name="money_ledger_entries")
    op.drop_table("money_ledger_entries")
    op.drop_index("ix_money_accounts_kind", table_name="money_accounts")
    op.drop_index("ix_money_accounts_shop_id", table_name="money_accounts")
    op.drop_table("money_accounts")
    op.execute("DROP TYPE IF EXISTS money_account_kind")
