"""Cash / bKash / Nagad / bank wallets — BD day-book style money accounts."""

from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import Boolean, Enum, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import MoneyAccountKind
from app.models.mixins import ShopScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin


class MoneyAccount(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "money_accounts"
    __table_args__ = (
        UniqueConstraint("shop_id", "kind", name="uq_money_accounts_shop_kind"),
    )

    kind: Mapped[MoneyAccountKind] = mapped_column(
        Enum(
            MoneyAccountKind,
            name="money_account_kind",
            values_callable=lambda x: [e.value for e in x],
        ),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    balance: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    is_system: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class MoneyLedgerEntry(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    __tablename__ = "money_ledger_entries"

    account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("money_accounts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    delta: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    balance_after: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    ref_type: Mapped[str] = mapped_column(String(40), nullable=False)
    ref_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    note: Mapped[str | None] = mapped_column(Text)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
