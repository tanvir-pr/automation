import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import BusinessType, ShopStatus
from app.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin


class Shop(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "shops"

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    business_type: Mapped[BusinessType] = mapped_column(
        Enum(BusinessType, name="business_type", values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        default=BusinessType.grocery,
        server_default="grocery",
        index=True,
    )
    status: Mapped[ShopStatus] = mapped_column(
        Enum(ShopStatus, name="shop_status", values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        default=ShopStatus.trial,
        index=True,
    )
    plan_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("plans.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    trial_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    access_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    free_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_comped: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Per-shop feature toggles (platform admin can flip any)
    feature_pos: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    feature_ai_chat: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    feature_rag: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    feature_sms: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    feature_mobile: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    feature_storefront: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    billing_email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(Text)
    division: Mapped[str | None] = mapped_column(String(80))
    district: Mapped[str | None] = mapped_column(String(80))
    upazila: Mapped[str | None] = mapped_column(String(80))
    union_name: Mapped[str | None] = mapped_column(String(120))
    logo_url: Mapped[str | None] = mapped_column(Text)

    users = relationship("User", back_populates="shop")
    plan = relationship("Plan", foreign_keys=[plan_id])


class StaffInvite(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "staff_invites"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("shops.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="staff")
    token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    invited_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    name: Mapped[str | None] = mapped_column(String(120))
