import secrets
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import BusinessRuleError, ConflictError, NotFoundError
from app.models.commerce import Coupon, Quotation, QuotationItem
from app.models.product import ProductVariant
from app.models.user import User
from app.modules.commerce.schemas import (
    CouponCreate,
    CouponPreview,
    CouponResponse,
    CouponUpdate,
    QuoteItemResponse,
    QuotationCreate,
    QuotationResponse,
)
from app.modules.sales.schemas import PaymentCreate, SaleCreate, SaleItemCreate
from app.modules.sales import service as sales_service


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _quote_no() -> str:
    return f"Q-{datetime.now().strftime('%y%m%d')}-{secrets.token_hex(3).upper()}"


async def list_coupons(session: AsyncSession, shop_id: UUID) -> list[CouponResponse]:
    rows = (
        await session.scalars(
            select(Coupon).where(Coupon.shop_id == shop_id).order_by(Coupon.created_at.desc())
        )
    ).all()
    return [CouponResponse.model_validate(r) for r in rows]


async def create_coupon(
    session: AsyncSession, shop_id: UUID, data: CouponCreate
) -> CouponResponse:
    exists = await session.scalar(
        select(Coupon.id).where(Coupon.shop_id == shop_id, Coupon.code == data.code)
    )
    if exists:
        raise ConflictError("Coupon code already exists")
    if data.discount_type == "percent" and data.value > 100:
        raise BusinessRuleError("Percent cannot exceed 100")
    coupon = Coupon(
        id=uuid4(),
        shop_id=shop_id,
        code=data.code,
        discount_type=data.discount_type,
        value=data.value,
        min_bill=data.min_bill,
        max_discount=data.max_discount,
        starts_at=data.starts_at,
        ends_at=data.ends_at,
        usage_limit=data.usage_limit,
        is_active=data.is_active,
    )
    session.add(coupon)
    await session.commit()
    await session.refresh(coupon)
    return CouponResponse.model_validate(coupon)


async def update_coupon(
    session: AsyncSession, shop_id: UUID, coupon_id: UUID, data: CouponUpdate
) -> CouponResponse:
    coupon = await session.scalar(
        select(Coupon).where(Coupon.id == coupon_id, Coupon.shop_id == shop_id)
    )
    if coupon is None:
        raise NotFoundError("Coupon not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(coupon, k, v)
    await session.commit()
    await session.refresh(coupon)
    return CouponResponse.model_validate(coupon)


async def resolve_coupon_discount(
    session: AsyncSession, shop_id: UUID, code: str | None, bill: Decimal
) -> tuple[Decimal, Coupon | None]:
    if not code:
        return Decimal("0"), None
    coupon = await session.scalar(
        select(Coupon).where(
            Coupon.shop_id == shop_id,
            Coupon.code == code.strip().upper(),
            Coupon.is_active.is_(True),
        )
    )
    if coupon is None:
        raise BusinessRuleError("Invalid coupon")
    now = _now()
    if coupon.starts_at and now < coupon.starts_at:
        raise BusinessRuleError("Coupon not started yet")
    if coupon.ends_at and now > coupon.ends_at:
        raise BusinessRuleError("Coupon expired")
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        raise BusinessRuleError("Coupon usage limit reached")
    if bill < coupon.min_bill:
        raise BusinessRuleError(f"Min bill ৳{coupon.min_bill} for this coupon")
    if coupon.discount_type == "percent":
        disc = (bill * coupon.value / Decimal("100")).quantize(Decimal("0.01"))
    else:
        disc = Decimal(coupon.value)
    if coupon.max_discount is not None:
        disc = min(disc, coupon.max_discount)
    disc = min(disc, bill)
    return disc, coupon


async def preview_coupon(
    session: AsyncSession, shop_id: UUID, code: str, bill: Decimal
) -> CouponPreview:
    disc, coupon = await resolve_coupon_discount(session, shop_id, code, bill)
    assert coupon is not None
    return CouponPreview(
        code=coupon.code,
        discount=disc,
        discount_type=coupon.discount_type,
        value=coupon.value,
    )


async def bump_coupon_use(session: AsyncSession, coupon: Coupon | None) -> None:
    if coupon is None:
        return
    coupon.used_count = int(coupon.used_count or 0) + 1


_QUOTE_LOAD = (
    selectinload(Quotation.items)
    .selectinload(QuotationItem.variant)
    .selectinload(ProductVariant.product),
)


def _quote_items(q: Quotation) -> list[QuoteItemResponse]:
    rows: list[QuoteItemResponse] = []
    for item in q.items or []:
        variant = getattr(item, "variant", None)
        product = getattr(variant, "product", None) if variant is not None else None
        rows.append(
            QuoteItemResponse(
                id=item.id,
                variant_id=item.variant_id,
                qty=item.qty,
                unit_price=item.unit_price,
                discount=item.discount,
                product_name=getattr(product, "name", None),
                variant_name=getattr(variant, "name", None),
            )
        )
    return rows


def _quote_response(q: Quotation) -> QuotationResponse:
    return QuotationResponse(
        id=q.id,
        quote_no=q.quote_no,
        customer_id=q.customer_id,
        customer_name=q.customer_name,
        status=q.status,
        subtotal=q.subtotal,
        discount=q.discount,
        total=q.total,
        note=q.note,
        valid_until=q.valid_until,
        converted_sale_id=q.converted_sale_id,
        created_at=q.created_at,
        items=_quote_items(q),
    )


async def list_quotations(session: AsyncSession, shop_id: UUID) -> list[QuotationResponse]:
    rows = (
        await session.scalars(
            select(Quotation)
            .where(Quotation.shop_id == shop_id)
            .options(*_QUOTE_LOAD)
            .order_by(Quotation.created_at.desc())
            .limit(100)
        )
    ).all()
    return [_quote_response(q) for q in rows]


async def create_quotation(
    session: AsyncSession, shop_id: UUID, user: User, data: QuotationCreate
) -> QuotationResponse:
    subtotal = Decimal("0")
    line_rows: list[dict] = []
    for item in data.items:
        variant = await session.scalar(
            select(ProductVariant).where(
                ProductVariant.id == item.variant_id, ProductVariant.shop_id == shop_id
            )
        )
        if variant is None:
            raise NotFoundError(f"Variant not found: {item.variant_id}")
        line_total = item.unit_price * item.qty - item.discount
        if line_total < 0:
            raise BusinessRuleError("Line discount too high")
        subtotal += item.unit_price * item.qty
        line_rows.append(
            {
                "variant_id": item.variant_id,
                "qty": item.qty,
                "unit_price": item.unit_price,
                "discount": item.discount,
            }
        )
    if data.discount > subtotal:
        raise BusinessRuleError("Discount exceeds subtotal")
    total = subtotal - data.discount
    quote = Quotation(
        id=uuid4(),
        shop_id=shop_id,
        quote_no=_quote_no(),
        customer_id=data.customer_id,
        customer_name=data.customer_name,
        user_id=user.id,
        status="draft",
        subtotal=subtotal,
        discount=data.discount,
        total=total,
        note=data.note,
        valid_until=data.valid_until,
    )
    session.add(quote)
    await session.flush()
    for row in line_rows:
        session.add(QuotationItem(id=uuid4(), quotation_id=quote.id, **row))
    await session.commit()
    loaded = await session.scalar(
        select(Quotation)
        .where(Quotation.id == quote.id)
        .options(*_QUOTE_LOAD)
    )
    assert loaded is not None
    return _quote_response(loaded)


async def convert_quotation(
    session: AsyncSession,
    shop_id: UUID,
    user: User,
    quotation_id: UUID,
    payments: list[PaymentCreate],
    shift_id: UUID | None = None,
    device_id: str | None = None,
    coupon_code: str | None = None,
):
    quote = await session.scalar(
        select(Quotation)
        .where(Quotation.id == quotation_id, Quotation.shop_id == shop_id)
        .options(*_QUOTE_LOAD)
    )
    if quote is None:
        raise NotFoundError("Quotation not found")
    if quote.status == "converted":
        raise BusinessRuleError("Already converted")
    if quote.status == "cancelled":
        raise BusinessRuleError("Cancelled quotation")
    sale_data = SaleCreate(
        items=[
            SaleItemCreate(
                variant_id=i.variant_id,
                qty=i.qty,
                unit_price=i.unit_price,
                discount=i.discount,
            )
            for i in quote.items
        ],
        payments=payments,
        customer_id=quote.customer_id,
        customer_name=quote.customer_name,
        discount=quote.discount,
        shift_id=shift_id,
        device_id=device_id,
        coupon_code=coupon_code,
    )
    sale = await sales_service.create_sale(session, sale_data, user)
    # re-load quote after sale commit
    quote = await session.scalar(select(Quotation).where(Quotation.id == quotation_id))
    if quote:
        quote.status = "converted"
        quote.converted_sale_id = sale.id
        await session.commit()
    return sale
