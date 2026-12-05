"""Feature gates — soft-lock AI/SMS when past_due."""

from __future__ import annotations

from fastapi import Depends
from typing import Annotated

from app.core.errors import ForbiddenError
from app.models.enums import ShopStatus
from app.models.shop import Shop
from app.models.user import User
from app.modules.auth.deps import get_current_user
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db


async def _shop_for(user: User, session: AsyncSession) -> Shop:
    shop = await session.get(Shop, user.shop_id)
    if shop is None:
        raise ForbiddenError("Shop not found")
    return shop


def shop_allows_ai(shop: Shop) -> bool:
    if shop.status == ShopStatus.suspended:
        return False
    if shop.status == ShopStatus.past_due:
        return False
    if shop.is_comped or shop.status == ShopStatus.free:
        return True
    # trial/active: plan entitlement checked lightly (AI on pro+)
    return shop.status in (ShopStatus.trial, ShopStatus.active, ShopStatus.free)


def shop_allows_sms(shop: Shop) -> bool:
    # Soft-lock SMS when past_due; daily SMS stays opt-in at caller
    if shop.status in (ShopStatus.suspended, ShopStatus.past_due):
        return False
    return True


async def require_ai_entitlement(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    shop = await _shop_for(user, session)
    if not shop_allows_ai(shop):
        raise ForbiddenError(
            "AI is locked for this shop (past due or suspended). Pay the invoice to unlock."
        )
    return user
