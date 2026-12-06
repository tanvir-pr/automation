import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Boolean, Date, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import ShopScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin


class ExpenseCategory(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    """Shop-defined cost categories beyond the built-in list."""

    __tablename__ = "expense_categories"
    __table_args__ = (
        UniqueConstraint("shop_id", "code", name="uq_expense_category_shop_code"),
    )

    code: Mapped[str] = mapped_column(String(40), nullable=False)
    label_en: Mapped[str] = mapped_column(String(120), nullable=False)
    label_bn: Mapped[str] = mapped_column(String(120), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class ShopExpense(UUIDPrimaryKeyMixin, ShopScopedMixin, TimestampMixin, Base):
    """Operating costs + inventory losses (nosto / expired) for a shop."""

    __tablename__ = "shop_expenses"

    category: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    expense_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    payment_method: Mapped[str | None] = mapped_column(String(20))
    note: Mapped[str | None] = mapped_column(Text)
    # Inventory loss extras
    reason: Mapped[str | None] = mapped_column(String(40))  # expired | damaged | theft | other
    variant_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("product_variants.id", ondelete="SET NULL"),
        index=True,
    )
    qty: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    unit_cost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )

    variant = relationship("ProductVariant")
