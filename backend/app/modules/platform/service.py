from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRuleError, NotFoundError
from app.models.billing import Invoice, Plan
from app.models.enums import InvoiceStatus, ShopStatus
from app.models.shop import Shop
from app.modules.billing import service as billing_service
from app.modules.billing.schemas import InvoiceResponse
from app.modules.platform.schemas import (
    GrantFreeRequest,
    PlatformShopRow,
    PlatformStats,
    SetPlanRequest,
    SetStatusRequest,
)


async def stats(session: AsyncSession) -> PlatformStats:
    shops_total = await session.scalar(select(func.count()).select_from(Shop)) or 0
    shops_active = await session.scalar(
        select(func.count()).select_from(Shop).where(Shop.status == ShopStatus.active)
    ) or 0
    shops_trial = await session.scalar(
        select(func.count()).select_from(Shop).where(Shop.status == ShopStatus.trial)
    ) or 0
    shops_suspended = await session.scalar(
        select(func.count()).select_from(Shop).where(Shop.status == ShopStatus.suspended)
    ) or 0
    shops_comped = await session.scalar(
        select(func.count()).select_from(Shop).where(
            or_(Shop.is_comped.is_(True), Shop.status == ShopStatus.free)
        )
    ) or 0
    open_invoices = await session.scalar(
        select(func.count()).select_from(Invoice).where(
            Invoice.status.in_([InvoiceStatus.open, InvoiceStatus.past_due])
        )
    ) or 0
    open_total = await session.scalar(
        select(func.coalesce(func.sum(Invoice.total_bdt), 0)).where(
            Invoice.status.in_([InvoiceStatus.open, InvoiceStatus.past_due])
        )
    ) or 0
    return PlatformStats(
        shops_total=int(shops_total),
        shops_active=int(shops_active),
        shops_trial=int(shops_trial),
        shops_suspended=int(shops_suspended),
        shops_comped=int(shops_comped),
        open_invoices=int(open_invoices),
        open_invoice_total_bdt=Decimal(str(open_total)),
    )


async def list_shops(session: AsyncSession, q: str | None = None) -> list[PlatformShopRow]:
    stmt = select(Shop).order_by(Shop.created_at.desc())
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Shop.name.ilike(like), Shop.slug.ilike(like), Shop.billing_email.ilike(like))
        )
    shops = (await session.scalars(stmt.limit(200))).all()
    rows: list[PlatformShopRow] = []
    for shop in shops:
        plan = await session.get(Plan, shop.plan_id) if shop.plan_id else None
        open_inv = await session.scalar(
            select(Invoice)
            .where(
                Invoice.shop_id == shop.id,
                Invoice.status.in_([InvoiceStatus.open, InvoiceStatus.past_due]),
            )
            .order_by(Invoice.created_at.desc())
            .limit(1)
        )
        rows.append(
            PlatformShopRow(
                id=shop.id,
                name=shop.name,
                slug=shop.slug,
                status=shop.status.value,
                is_comped=shop.is_comped,
                free_until=shop.free_until,
                billing_email=shop.billing_email,
                phone=shop.phone,
                plan_id=shop.plan_id,
                plan_code=plan.code if plan else None,
                plan_name=plan.name if plan else None,
                created_at=shop.created_at,
                open_invoice_total_bdt=open_inv.total_bdt if open_inv else None,
            )
        )
    return rows


async def get_shop(session: AsyncSession, shop_id: UUID) -> PlatformShopRow:
    rows = await list_shops(session)
    for r in rows:
        if r.id == shop_id:
            return r
    raise NotFoundError("Shop not found")


async def grant_free(session: AsyncSession, shop_id: UUID, body: GrantFreeRequest) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    shop.is_comped = body.is_comped
    if body.free_forever:
        shop.status = ShopStatus.free
        shop.free_until = None
    else:
        shop.free_until = body.free_until
        if body.free_until and body.free_until > datetime.now(UTC):
            shop.status = ShopStatus.free
    await session.commit()
    return await get_shop(session, shop_id)


async def set_plan(session: AsyncSession, shop_id: UUID, body: SetPlanRequest) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    plan = await session.scalar(select(Plan).where(Plan.code == body.plan_code, Plan.is_active.is_(True)))
    if plan is None:
        raise NotFoundError("Plan not found")
    shop.plan_id = plan.id
    await session.commit()
    return await get_shop(session, shop_id)


async def set_status(session: AsyncSession, shop_id: UUID, body: SetStatusRequest) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    try:
        shop.status = ShopStatus(body.status)
    except ValueError as exc:
        raise BusinessRuleError("Invalid status") from exc
    await session.commit()
    return await get_shop(session, shop_id)


async def shop_invoices(session: AsyncSession, shop_id: UUID) -> list[InvoiceResponse]:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    return await billing_service.list_invoices(session, shop_id)


async def generate_invoice_for_shop(
    session: AsyncSession, shop_id: UUID, month: str | None = None
) -> InvoiceResponse:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    return await billing_service.generate_month_invoice(session, shop, month)


async def mark_invoice_paid(session: AsyncSession, shop_id: UUID, invoice_id: UUID) -> InvoiceResponse:
    from sqlalchemy.orm import selectinload

    inv = await session.scalar(
        select(Invoice)
        .options(selectinload(Invoice.lines))
        .where(Invoice.id == invoice_id, Invoice.shop_id == shop_id)
    )
    if inv is None:
        raise NotFoundError("Invoice not found")
    inv.status = InvoiceStatus.paid
    inv.paid_at = datetime.now(UTC)
    shop = await session.get(Shop, shop_id)
    if shop and shop.status == ShopStatus.past_due:
        shop.status = ShopStatus.active
    await session.commit()
    await session.refresh(inv, attribute_names=["lines"])
    return InvoiceResponse.model_validate(inv)
