from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRuleError, NotFoundError
from app.models.billing import Invoice, Plan
from app.models.business_type_request import BusinessTypeChangeRequest
from app.models.enums import BusinessType, InvoiceStatus, ShopStatus
from app.models.shop import Shop
from app.models.user import User
from app.modules.billing import service as billing_service
from app.modules.billing.entitlements import effective_features, shop_access_active
from app.modules.billing.schemas import InvoiceResponse
from app.modules.platform.schemas import (
    BusinessTypeChangeRequestRow,
    ExtendAccessRequest,
    GrantFreeRequest,
    PlatformShopRow,
    PlatformStats,
    ReviewBusinessTypeRequest,
    SetBusinessTypeRequest,
    SetFeaturesRequest,
    SetPlanRequest,
    SetStatusRequest,
    ShopFeatures,
)


def _days_remaining(shop: Shop) -> int | None:
    if shop.is_comped or shop.status == ShopStatus.free:
        if shop.free_until is None:
            return None
        end = shop.free_until
    else:
        end = shop.access_ends_at or shop.trial_ends_at
    if end is None:
        return None
    if end.tzinfo is None:
        end = end.replace(tzinfo=UTC)
    delta = end - datetime.now(UTC)
    return max(0, int(delta.total_seconds() // 86400))


def _shop_features(shop: Shop) -> ShopFeatures:
    return ShopFeatures(
        pos=shop.feature_pos,
        ai_chat=shop.feature_ai_chat,
        rag=shop.feature_rag,
        sms=shop.feature_sms,
        mobile=shop.feature_mobile,
        storefront=shop.feature_storefront,
    )


def _effective(shop: Shop) -> ShopFeatures:
    eff = effective_features(shop)
    return ShopFeatures(**eff)


def _row(shop: Shop, plan: Plan | None, open_inv: Invoice | None) -> PlatformShopRow:
    return PlatformShopRow(
        id=shop.id,
        name=shop.name,
        slug=shop.slug,
        status=shop.status.value,
        business_type=shop.business_type or BusinessType.grocery,
        is_comped=shop.is_comped,
        free_until=shop.free_until,
        access_ends_at=shop.access_ends_at or shop.trial_ends_at,
        access_active=shop_access_active(shop),
        days_remaining=_days_remaining(shop),
        features=_shop_features(shop),
        features_effective=_effective(shop),
        billing_email=shop.billing_email,
        phone=shop.phone,
        plan_id=shop.plan_id,
        plan_code=plan.code if plan else None,
        plan_name=plan.name if plan else None,
        created_at=shop.created_at,
        open_invoice_total_bdt=open_inv.total_bdt if open_inv else None,
    )


def _apply_business_type(shop: Shop, business_type: BusinessType) -> None:
    shop.business_type = business_type
    if business_type == BusinessType.fcommerce:
        shop.feature_storefront = True


def _request_row(row: BusinessTypeChangeRequest, shop: Shop) -> BusinessTypeChangeRequestRow:
    return BusinessTypeChangeRequestRow(
        id=row.id,
        shop_id=row.shop_id,
        shop_name=shop.name,
        shop_slug=shop.slug,
        current_type=row.current_type,
        requested_type=row.requested_type,
        reason=row.reason,
        status=row.status,
        admin_note=row.admin_note,
        created_at=row.created_at,
        reviewed_at=row.reviewed_at,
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
        rows.append(_row(shop, plan, open_inv))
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


async def extend_access(
    session: AsyncSession, shop_id: UUID, body: ExtendAccessRequest
) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    now = datetime.now(UTC)
    base = shop.access_ends_at or shop.trial_ends_at or now
    if base.tzinfo is None:
        base = base.replace(tzinfo=UTC)
    if base < now:
        base = now
    shop.access_ends_at = base + timedelta(days=body.days)
    shop.trial_ends_at = shop.access_ends_at
    if shop.status in (ShopStatus.past_due, ShopStatus.trial):
        shop.status = ShopStatus.active
    await session.commit()
    return await get_shop(session, shop_id)


async def set_features(
    session: AsyncSession, shop_id: UUID, body: SetFeaturesRequest
) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    mapping = {
        "pos": "feature_pos",
        "ai_chat": "feature_ai_chat",
        "rag": "feature_rag",
        "sms": "feature_sms",
        "mobile": "feature_mobile",
        "storefront": "feature_storefront",
    }
    data = body.model_dump(exclude_unset=True)
    if not data:
        raise BusinessRuleError("No features provided")
    for key, col in mapping.items():
        if key in data and data[key] is not None:
            setattr(shop, col, bool(data[key]))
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


async def set_business_type(
    session: AsyncSession, shop_id: UUID, body: SetBusinessTypeRequest, admin: User
) -> PlatformShopRow:
    shop = await session.get(Shop, shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    _apply_business_type(shop, body.business_type)

    pending = (
        await session.scalars(
            select(BusinessTypeChangeRequest).where(
                BusinessTypeChangeRequest.shop_id == shop_id,
                BusinessTypeChangeRequest.status == "pending",
            )
        )
    ).all()
    now = datetime.now(UTC)
    for req in pending:
        if req.requested_type == body.business_type:
            req.status = "approved"
        else:
            req.status = "cancelled"
        req.admin_note = body.admin_note
        req.reviewed_by = admin.id
        req.reviewed_at = now

    await session.commit()
    return await get_shop(session, shop_id)


async def list_business_type_requests(
    session: AsyncSession, status_filter: str | None = "pending"
) -> list[BusinessTypeChangeRequestRow]:
    stmt = (
        select(BusinessTypeChangeRequest, Shop)
        .join(Shop, Shop.id == BusinessTypeChangeRequest.shop_id)
        .order_by(BusinessTypeChangeRequest.created_at.desc())
        .limit(100)
    )
    if status_filter:
        stmt = stmt.where(BusinessTypeChangeRequest.status == status_filter)
    rows = (await session.execute(stmt)).all()
    return [_request_row(req, shop) for req, shop in rows]


async def review_business_type_request(
    session: AsyncSession,
    request_id: UUID,
    body: ReviewBusinessTypeRequest,
    admin: User,
) -> BusinessTypeChangeRequestRow:
    req = await session.get(BusinessTypeChangeRequest, request_id)
    if req is None:
        raise NotFoundError("Application not found")
    if req.status != "pending":
        raise BusinessRuleError("Application already reviewed")
    shop = await session.get(Shop, req.shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")

    now = datetime.now(UTC)
    req.reviewed_by = admin.id
    req.reviewed_at = now
    req.admin_note = body.admin_note
    if body.approve:
        _apply_business_type(shop, req.requested_type)
        req.status = "approved"
        others = (
            await session.scalars(
                select(BusinessTypeChangeRequest).where(
                    BusinessTypeChangeRequest.shop_id == shop.id,
                    BusinessTypeChangeRequest.status == "pending",
                    BusinessTypeChangeRequest.id != req.id,
                )
            )
        ).all()
        for other in others:
            other.status = "cancelled"
            other.reviewed_by = admin.id
            other.reviewed_at = now
            other.admin_note = "Superseded by another approval"
    else:
        req.status = "rejected"

    await session.commit()
    await session.refresh(req)
    return _request_row(req, shop)
