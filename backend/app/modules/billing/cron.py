"""Month-end invoicing + past_due / soft-lock transitions."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import BusinessRuleError
from app.models.billing import Invoice
from app.models.enums import InvoiceStatus, ShopStatus
from app.models.shop import Shop
from app.modules.billing import service as billing_service
from app.modules.billing.usage import current_billing_month


async def run_billing_cycle(session: AsyncSession, *, month: str | None = None) -> dict:
    """Generate open invoices for active/trial shops and mark overdue invoices past_due."""
    billing_month = month or current_billing_month()
    # Prefer previous calendar month for "month end" runs on day 1–5
    today = date.today()
    if month is None and today.day <= settings.BILLING_DUE_DAYS:
        first = today.replace(day=1)
        prev = first - timedelta(days=1)
        billing_month = f"{prev.year:04d}-{prev.month:02d}"

    shops = (
        await session.scalars(
            select(Shop).where(
                Shop.status.in_(
                    [ShopStatus.trial, ShopStatus.active, ShopStatus.past_due]
                ),
                Shop.is_comped.is_(False),
            )
        )
    ).all()

    created = 0
    skipped = 0
    errors: list[dict] = []
    for shop in shops:
        if shop.status == ShopStatus.free:
            skipped += 1
            continue
        try:
            await billing_service.generate_month_invoice(session, shop, billing_month)
            created += 1
        except BusinessRuleError:
            skipped += 1
        except Exception as exc:  # noqa: BLE001
            errors.append({"shop_id": str(shop.id), "error": str(exc)})

    # Overdue open invoices → past_due status on invoice + shop
    overdue = (
        await session.scalars(
            select(Invoice).where(
                Invoice.status == InvoiceStatus.open,
                Invoice.due_date.is_not(None),
                Invoice.due_date < today,
            )
        )
    ).all()
    marked = 0
    for inv in overdue:
        inv.status = InvoiceStatus.past_due
        shop = await session.get(Shop, inv.shop_id)
        if shop and shop.status not in (ShopStatus.suspended, ShopStatus.free) and not shop.is_comped:
            shop.status = ShopStatus.past_due
            marked += 1
    await session.commit()

    return {
        "billing_month": billing_month,
        "invoices_created": created,
        "skipped": skipped,
        "shops_marked_past_due": marked,
        "errors": errors,
        "ran_at": datetime.now(UTC).isoformat(),
    }


async def soft_lock_shop(session: AsyncSession, shop_id: UUID) -> None:
    shop = await session.get(Shop, shop_id)
    if shop and not shop.is_comped:
        shop.status = ShopStatus.past_due
        await session.commit()
