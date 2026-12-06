"""Feature gates — access window + per-shop flags + soft-lock."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import ForbiddenError
from app.db.session import get_db
from app.models.billing import Plan
from app.models.enums import ShopStatus
from app.models.shop import Shop
from app.models.user import User
from app.modules.auth.deps import get_current_user


FEATURE_KEYS = (
    "pos",
    "ai_chat",
    "rag",
    "sms",
    "mobile",
    "storefront",
)


def _aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt


def shop_access_active(shop: Shop) -> bool:
    """Shop may use enabled features while access window is open."""
    if shop.status == ShopStatus.suspended:
        return False
    if shop.is_comped or shop.status == ShopStatus.free:
        if shop.free_until is None:
            return True
        return _aware(shop.free_until) >= datetime.now(UTC)
    end = _aware(shop.access_ends_at) or _aware(shop.trial_ends_at)
    if end is None:
        # Legacy rows without dates: allow until admin sets window
        return shop.status not in (ShopStatus.suspended, ShopStatus.past_due)
    return end >= datetime.now(UTC)


def feature_flag(shop: Shop, key: str) -> bool:
    return bool(getattr(shop, f"feature_{key}", False))


def effective_features(shop: Shop) -> dict[str, bool]:
    """What the shop can use right now (access window ∩ flags ∩ not past_due for AI/SMS)."""
    access = shop_access_active(shop)
    past_due = shop.status == ShopStatus.past_due
    out: dict[str, bool] = {}
    for key in FEATURE_KEYS:
        enabled = feature_flag(shop, key)
        if key in ("ai_chat", "rag", "sms") and past_due:
            enabled = False
        out[key] = bool(access and enabled)
    return out


async def _shop_with_plan(user: User, session: AsyncSession) -> tuple[Shop, Plan | None]:
    shop = await session.scalar(
        select(Shop).where(Shop.id == user.shop_id).options(selectinload(Shop.plan))
    )
    if shop is None:
        raise ForbiddenError("Shop not found")
    return shop, shop.plan


def shop_allows_ai(shop: Shop, plan: Plan | None = None) -> bool:  # noqa: ARG001
    return effective_features(shop).get("ai_chat", False)


def shop_allows_sms(shop: Shop) -> bool:
    return effective_features(shop).get("sms", False)


def shop_allows_rag(shop: Shop, plan: Plan | None = None) -> bool:  # noqa: ARG001
    return effective_features(shop).get("rag", False)


def shop_allows_storefront(shop: Shop, plan: Plan | None = None) -> bool:  # noqa: ARG001
    return effective_features(shop).get("storefront", False)


def shop_allows_pos(shop: Shop) -> bool:
    return effective_features(shop).get("pos", False)


async def require_ai_entitlement(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    shop, _plan = await _shop_with_plan(user, session)
    if not shop_allows_ai(shop):
        raise ForbiddenError(
            "AI chat is off for this shop (feature disabled, access expired, or past due). "
            "Ask the platform admin to extend access or enable AI."
        )
    return user
