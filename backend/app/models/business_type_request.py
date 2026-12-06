import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import BusinessType
from app.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin


class BusinessTypeChangeRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "business_type_change_requests"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("shops.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    requested_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
    current_type: Mapped[BusinessType] = mapped_column(
        Enum(BusinessType, name="business_type", values_callable=lambda x: [e.value for e in x], create_constraint=False),
        nullable=False,
    )
    requested_type: Mapped[BusinessType] = mapped_column(
        Enum(BusinessType, name="business_type", values_callable=lambda x: [e.value for e in x], create_constraint=False),
        nullable=False,
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending", index=True)
    admin_note: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    shop = relationship("Shop")
