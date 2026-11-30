"""Record metered usage (SMS / LLM / other) against the current shop."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.billing import Plan, UsageEvent
from app.models.enums import UsageKind
from app.models.shop import Shop


def current_billing_month(now: datetime | None = None) -> str:
    dt = now or datetime.now(UTC)
    return f"{dt.year:04d}-{dt.month:02d}"


async def _plan_for_shop(session: AsyncSession, shop: Shop) -> Plan | None:
    if shop.plan_id:
        return await session.get(Plan, shop.plan_id)
    return None


async def record_usage(
    session: AsyncSession,
    *,
    shop_id: UUID,
    kind: UsageKind,
    quantity: Decimal | float | int = 1,
    meta: dict | None = None,
    commit: bool = True,
) -> UsageEvent | None:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        return None
    # Comped / free shops still meter for visibility, but unit cost = 0 for invoice later
    plan = await _plan_for_shop(session, shop)
    qty = Decimal(str(quantity))
    if kind == UsageKind.sms:
        rate = (
            plan.sms_overage_rate_bdt
            if plan is not None
            else Decimal(str(settings.DEFAULT_SMS_RATE_BDT))
        )
    elif kind == UsageKind.llm:
        rate = (
            plan.llm_overage_rate_bdt
            if plan is not None
            else Decimal(str(settings.DEFAULT_LLM_RATE_BDT))
        )
    else:
        rate = Decimal("0")

    # For display we store list price; invoice builder applies included quotas
    event = UsageEvent(
        id=uuid4(),
        shop_id=shop_id,
        kind=kind,
        quantity=qty,
        unit_cost_bdt=rate,
        amount_bdt=(qty * rate).quantize(Decimal("0.01")),
        billing_month=current_billing_month(),
        meta=meta,
    )
    session.add(event)
    if commit:
        await session.commit()
        await session.refresh(event)
    return event
