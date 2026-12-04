"""Central tenant helpers — forbid unscoped business queries."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import Select
from sqlalchemy.sql import ColumnElement

DEFAULT_SHOP_ID = UUID("00000000-0000-4000-8000-000000000001")


def require_shop_id(shop_id: UUID | None) -> UUID:
    if shop_id is None:
        raise ValueError("shop_id is required for tenant-scoped queries")
    return shop_id


def with_shop[T](stmt: Select[T], column: ColumnElement[UUID], shop_id: UUID) -> Select[T]:
    return stmt.where(column == require_shop_id(shop_id))
