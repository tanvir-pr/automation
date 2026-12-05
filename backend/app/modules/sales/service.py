import secrets
from datetime import UTC, date, datetime, time, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import BusinessRuleError, ConflictError, NotFoundError
from app.models.customer import Customer
from app.models.enums import PaymentMethod, PaymentType, StockMovementType
from app.models.product import ProductVariant
from app.models.sales import Payment, Return, Sale, SaleItem
from app.models.stock import StockMovement
from app.models.system import ReceiptLog
from app.models.user import User
from app.modules.customers import service as customers_service
from app.modules.customers.service import get_customer_due
from app.modules.sales.schemas import (
    InvoiceDelivery,
    LoyaltySaleInfo,
    ReceiptResponse,
    ReturnCreate,
    ReturnResponse,
    SaleCreate,
    SaleItemResponse,
    SaleNotifyRequest,
    SaleNotifyResponse,
    SaleResponse,
)
from app.modules.stock.helpers import allocate_fifo


def _bill_no() -> str:
    return f"BILL-{datetime.now(UTC).strftime('%Y%m%d%H%M%S%f')}"


_SALE_LOAD = (
    selectinload(Sale.items).selectinload(SaleItem.variant).selectinload(ProductVariant.product),
    selectinload(Sale.payments),
    selectinload(Sale.customer),
)


async def _load_sale(session: AsyncSession, shop_id: UUID, sale_id: UUID) -> Sale:
    sale = await session.scalar(
        select(Sale)
        .where(Sale.id == sale_id, Sale.shop_id == shop_id)
        .options(*_SALE_LOAD)
    )
    if sale is None:
        raise NotFoundError("Sale not found")
    return sale


def _sale_items(sale: Sale) -> list[SaleItemResponse]:
    rows: list[SaleItemResponse] = []
    for item in sale.items:
        variant = getattr(item, "variant", None)
        product = getattr(variant, "product", None) if variant is not None else None
        rows.append(
            SaleItemResponse(
                id=item.id,
                variant_id=item.variant_id,
                batch_id=item.batch_id,
                qty=item.qty,
                unit_price=item.unit_price,
                discount=item.discount,
                product_name=getattr(product, "name", None),
                variant_name=getattr(variant, "name", None),
            )
        )
    return rows


def _sale_response(
    sale: Sale,
    invoice_delivery: InvoiceDelivery | None = None,
    loyalty: LoyaltySaleInfo | None = None,
) -> SaleResponse:
    pts_disc = getattr(sale, "points_discount", None) or Decimal("0")
    pts_red = int(getattr(sale, "points_redeemed", 0) or 0)
    if loyalty is None and (pts_disc or pts_red):
        loyalty = LoyaltySaleInfo(
            points_redeemed=pts_red,
            points_earned=0,
            points_balance=0,
            points_discount=pts_disc,
        )
    cust = getattr(sale, "customer", None)
    return SaleResponse(
        id=sale.id,
        bill_no=sale.bill_no,
        customer_id=sale.customer_id,
        customer_name=getattr(cust, "name", None) if cust is not None else None,
        customer_phone=getattr(cust, "phone", None) if cust is not None else None,
        customer_email=getattr(cust, "email", None) if cust is not None else None,
        user_id=sale.user_id,
        shift_id=sale.shift_id,
        branch_id=sale.branch_id,
        device_id=sale.device_id,
        subtotal=sale.subtotal,
        discount=sale.discount,
        points_discount=pts_disc,
        points_redeemed=pts_red,
        total=sale.total,
        public_token=getattr(sale, "public_token", None),
        created_at=sale.created_at,
        items=_sale_items(sale),
        payments=[
            {
                "id": p.id,
                "payment_type": p.payment_type.value,
                "method": p.method,
                "amount": p.amount,
                "txn_id": p.txn_id,
            }
            for p in sale.payments
        ],
        invoice_delivery=invoice_delivery,
        loyalty=loyalty,
    )


async def _deliver_invoice(
    session: AsyncSession,
    shop_id: UUID,
    *,
    sale: Sale,
    phone: str | None,
    email: str | None,
    customer_id: UUID | None,
) -> InvoiceDelivery:
    """Send invoice SMS and/or email when contact is present (mock providers OK)."""
    from app.integrations.notify import send_email, send_sms
    from app.models.enums import SmsPurpose

    phone = (phone or "").strip() or None
    email = (email or "").strip() or None
    delivery = InvoiceDelivery(phone=phone, email=email)

    if not phone and not email:
        delivery.detail = "No phone or email — print invoice manually"
        return delivery

    pts = getattr(sale, "points_discount", None) or Decimal("0")
    pts_note = (
        f" Points discount ৳{pts} ({getattr(sale, 'points_redeemed', 0)} pts)."
        if pts and pts > 0
        else ""
    )
    body = (
        f"Dokan invoice {sale.bill_no}: subtotal ৳{sale.subtotal}, "
        f"bill discount ৳{sale.discount},{pts_note} payable ৳{sale.total}. "
        f"Thank you for your purchase."
    )
    bits: list[str] = []

    if phone:
        await send_sms(
            session,
            shop_id,
            purpose=SmsPurpose.other,
            to_phone=phone,
            body=body,
            customer_id=customer_id,
            meta={"kind": "invoice", "bill_no": sale.bill_no, "sale_id": str(sale.id)},
        )
        delivery.sms_sent = True
        bits.append(f"SMS → {phone}")

    if email:
        await send_email(
            session,
            shop_id,
            to_email=email,
            subject=f"Invoice {sale.bill_no}",
            body=body,
            customer_id=customer_id,
            meta={"kind": "invoice", "bill_no": sale.bill_no, "sale_id": str(sale.id)},
        )
        delivery.email_sent = True
        bits.append(f"Email → {email}")

    delivery.detail = " · ".join(bits)
    return delivery


async def create_sale(session: AsyncSession, data: SaleCreate, user: User) -> SaleResponse:
    shop_id = user.shop_id
    line_rows: list[dict] = []
    subtotal = Decimal("0")

    for item in data.items:
        variant = await session.scalar(
            select(ProductVariant).where(
                ProductVariant.id == item.variant_id,
                ProductVariant.shop_id == shop_id,
            )
        )
        if variant is None or not variant.is_active:
            raise NotFoundError(f"Variant not found: {item.variant_id}")

        if item.unit_price is not None:
            unit_price = item.unit_price
        elif item.use_dealer_price:
            unit_price = variant.dealer_price
        else:
            unit_price = variant.retail_price

        allocations = await allocate_fifo(session, item.variant_id, item.qty)
        # Distribute line discount proportionally across FIFO splits
        remaining_discount = item.discount
        for idx, (batch_id, alloc_qty) in enumerate(allocations):
            portion = (
                remaining_discount
                if idx == len(allocations) - 1
                else (item.discount * alloc_qty / item.qty).quantize(Decimal("0.01"))
            )
            remaining_discount -= portion
            line_total = unit_price * alloc_qty - portion
            if line_total < 0:
                raise BusinessRuleError("Line discount exceeds line total")
            subtotal += unit_price * alloc_qty
            line_rows.append(
                {
                    "variant_id": item.variant_id,
                    "batch_id": batch_id,
                    "qty": alloc_qty,
                    "unit_price": unit_price,
                    "discount": portion,
                }
            )

    from app.modules.commerce import service as commerce_service

    coupon_disc, coupon = await commerce_service.resolve_coupon_discount(
        session, shop_id, data.coupon_code, subtotal
    )
    bill_discount = data.discount + coupon_disc
    if bill_discount > subtotal:
        raise BusinessRuleError("Bill discount exceeds subtotal")

    customer = await customers_service.resolve_customer_for_sale(
        session,
        shop_id,
        customer_id=data.customer_id,
        phone=data.invoice_phone,
        email=data.invoice_email,
        name=data.customer_name,
    )

    bill_after_discount = subtotal - bill_discount
    points_redeemed = 0
    points_earned = 0
    points_discount = Decimal("0")
    loyalty_info: LoyaltySaleInfo | None = None

    if data.points_to_redeem:
        if customer is None:
            raise BusinessRuleError("Find customer by phone/email to redeem points")
        points_redeemed, points_earned, points_discount = await customers_service.apply_loyalty(
            customer,
            points_to_redeem=data.points_to_redeem,
            purchase_total_before_points=bill_after_discount,
        )
    elif customer is not None:
        points_earned = customers_service.points_earned_for_amount(bill_after_discount)
        customer.loyalty_points = int(customer.loyalty_points or 0) + points_earned

    total = bill_after_discount - points_discount
    if total < 0:
        raise BusinessRuleError("Total cannot be negative")

    paid = sum((p.amount for p in data.payments), Decimal("0"))
    if paid != total:
        raise BusinessRuleError(f"Payments ({paid}) must equal total ({total})")

    credit_amount = sum(
        (p.amount for p in data.payments if p.method == PaymentMethod.credit),
        Decimal("0"),
    )
    if credit_amount > 0:
        if customer is None:
            raise BusinessRuleError("Credit sale needs a customer (phone + email)")
        due = await get_customer_due(session, shop_id, customer.id)
        # credit_limit 0 = unlimited (common for BD bakir until shop sets a cap)
        limit = customer.credit_limit or Decimal("0")
        if limit > 0 and due + credit_amount > limit:
            raise BusinessRuleError(
                f"Credit limit exceeded (due {due}, limit {limit})"
            )

    if customer is not None:
        loyalty_info = LoyaltySaleInfo(
            points_redeemed=points_redeemed,
            points_earned=points_earned,
            points_balance=int(customer.loyalty_points or 0),
            points_discount=points_discount,
        )

    sale = Sale(
        shop_id=shop_id,
        bill_no=_bill_no(),
        customer_id=customer.id if customer else None,
        user_id=user.id,
        shift_id=data.shift_id,
        branch_id=data.branch_id or user.branch_id,
        device_id=data.device_id,
        subtotal=subtotal,
        discount=bill_discount,
        public_token=secrets.token_urlsafe(18),
        points_discount=points_discount,
        points_redeemed=points_redeemed,
        total=total,
    )
    session.add(sale)
    await session.flush()

    for row in line_rows:
        sale_item = SaleItem(sale_id=sale.id, **row)
        session.add(sale_item)
        await session.flush()
        session.add(
            StockMovement(
                shop_id=shop_id,
                variant_id=row["variant_id"],
                batch_id=row["batch_id"],
                movement_type=StockMovementType.sale,
                qty=-row["qty"],
                ref_type="sale",
                ref_id=sale.id,
                user_id=user.id,
                shift_id=data.shift_id,
                branch_id=data.branch_id or user.branch_id,
                device_id=data.device_id,
            )
        )

    from app.modules.money.service import apply_delta

    for p in data.payments:
        session.add(
            Payment(
                shop_id=shop_id,
                payment_type=PaymentType.sale,
                sale_id=sale.id,
                customer_id=customer.id if customer else data.customer_id,
                method=p.method,
                amount=p.amount,
                txn_id=p.txn_id,
                user_id=user.id,
            )
        )
        if p.method != PaymentMethod.credit:
            await apply_delta(
                session,
                shop_id,
                method=p.method,
                delta=Decimal(p.amount),
                ref_type="sale",
                ref_id=sale.id,
                note=f"Sale {sale.bill_no}",
                user_id=user.id,
            )

    from app.modules.commissions.service import apply_commission_for_sale

    await apply_commission_for_sale(session, sale)

    invoice_phone = data.invoice_phone or (customer.phone if customer else None)
    invoice_email = data.invoice_email or (customer.email if customer else None)
    delivery = await _deliver_invoice(
        session,
        shop_id,
        sale=sale,
        phone=invoice_phone,
        email=invoice_email,
        customer_id=customer.id if customer else None,
    )

    from app.models.shop import Shop

    shop_row = await session.get(Shop, shop_id)

    def _shop_address_line(shop: Shop | None) -> str | None:
        if shop is None:
            return None
        parts = [
            getattr(shop, "address", None),
            getattr(shop, "union_name", None),
            getattr(shop, "upazila", None),
            getattr(shop, "district", None),
            getattr(shop, "division", None),
        ]
        line = ", ".join(str(p).strip() for p in parts if p and str(p).strip())
        return line or None

    payload = {
        "bill_no": sale.bill_no,
        "shop_name": getattr(shop_row, "name", None),
        "shop_phone": getattr(shop_row, "phone", None),
        "shop_address": _shop_address_line(shop_row),
        "shop_division": getattr(shop_row, "division", None),
        "shop_district": getattr(shop_row, "district", None),
        "shop_upazila": getattr(shop_row, "upazila", None),
        "shop_union": getattr(shop_row, "union_name", None),
        "customer_name": (customer.name if customer else data.customer_name) or None,
        "customer_phone": invoice_phone,
        "customer_email": invoice_email,
        "subtotal": str(subtotal),
        "bill_discount": str(bill_discount),
        "coupon_code": data.coupon_code,
        "points_discount": str(points_discount),
        "points_redeemed": points_redeemed,
        "points_earned": points_earned,
        "points_balance": (
            int(loyalty_info.points_balance) if loyalty_info is not None else None
        ),
        "total": str(total),
        "discount": str(bill_discount),
        "public_token": sale.public_token,
        "items": [
            {
                "variant_id": str(r["variant_id"]),
                "qty": str(r["qty"]),
                "unit_price": str(r["unit_price"]),
            }
            for r in line_rows
        ],
        "payments": [{"method": p.method.value, "amount": str(p.amount)} for p in data.payments],
        "invoice_delivery": delivery.model_dump(),
        "loyalty": loyalty_info.model_dump(mode="json") if loyalty_info else None,
        "reconciliation": {
            "subtotal": str(subtotal),
            "minus_bill_discount": str(bill_discount),
            "minus_points_discount": str(points_discount),
            "equals_payable": str(total),
            "payments_sum": str(paid),
        },
    }
    session.add(
        ReceiptLog(
            shop_id=shop_id,
            sale_id=sale.id,
            printed_by=user.id,
            is_copy=False,
            payload=payload,
        )
    )
    await commerce_service.bump_coupon_use(session, coupon)

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Duplicate transaction id or bill number") from exc

    loaded = await _load_sale(session, shop_id, sale.id)
    return _sale_response(loaded, invoice_delivery=delivery, loyalty=loyalty_info)


async def list_sales(
    session: AsyncSession,
    shop_id: UUID,
    *,
    limit: int = 50,
    offset: int = 0,
    from_date: date | None = None,
    to_date: date | None = None,
    method: str | None = None,
    q: str | None = None,
) -> list[SaleResponse]:
    stmt = select(Sale).where(Sale.shop_id == shop_id).options(*_SALE_LOAD)
    if from_date:
        start = datetime.combine(from_date, time.min, tzinfo=timezone.utc)
        stmt = stmt.where(Sale.created_at >= start)
    if to_date:
        end = datetime.combine(to_date, time.max, tzinfo=timezone.utc)
        stmt = stmt.where(Sale.created_at <= end)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(Sale.bill_no.ilike(pattern))
    if method:
        try:
            pm = PaymentMethod(method)
        except ValueError as exc:
            raise BusinessRuleError(f"Invalid payment method: {method}") from exc
        stmt = (
            stmt.join(Payment, Payment.sale_id == Sale.id)
            .where(Payment.method == pm, Payment.shop_id == shop_id)
            .distinct()
        )
    rows = (
        await session.scalars(
            stmt.order_by(Sale.created_at.desc()).offset(offset).limit(limit)
        )
    ).all()
    return [_sale_response(s) for s in rows]


async def get_sale_by_bill(session: AsyncSession, shop_id: UUID, bill_no: str) -> SaleResponse:
    sale = await session.scalar(
        select(Sale)
        .where(Sale.bill_no == bill_no, Sale.shop_id == shop_id)
        .options(*_SALE_LOAD)
    )
    if sale is None:
        raise NotFoundError("Sale not found")
    return _sale_response(sale)


async def notify_sale(
    session: AsyncSession, shop_id: UUID, bill_no: str, data: SaleNotifyRequest
) -> SaleNotifyResponse:
    """Resend invoice via SMS / email, or return a WhatsApp share URL."""
    from urllib.parse import quote

    from app.integrations.notify import send_email, send_sms
    from app.models.enums import SmsPurpose

    sale = await session.scalar(
        select(Sale)
        .where(Sale.bill_no == bill_no, Sale.shop_id == shop_id)
        .options(*_SALE_LOAD)
    )
    if sale is None:
        raise NotFoundError("Sale not found")

    customer = None
    if sale.customer_id:
        customer = await session.get(Customer, sale.customer_id)

    phone = (data.phone or (customer.phone if customer else None) or "").strip() or None
    email = (data.email or (customer.email if customer else None) or "").strip() or None
    channels = set(data.channels or ["sms", "email"])

    body = (
        f"Dokan invoice {sale.bill_no}: subtotal ৳{sale.subtotal}, "
        f"bill discount ৳{sale.discount}, payable ৳{sale.total}. "
        f"Thank you for your purchase."
    )
    bits: list[str] = []
    sms_sent = False
    email_sent = False
    wa_url: str | None = None

    if "sms" in channels:
        if not phone:
            raise BusinessRuleError("No phone for SMS — pass phone or link a customer")
        log = await send_sms(
            session,
            shop_id,
            purpose=SmsPurpose.other,
            to_phone=phone,
            body=body,
            customer_id=sale.customer_id,
            meta={"kind": "invoice_resend", "bill_no": sale.bill_no},
        )
        sms_sent = log.provider_status in ("sent", "mock_sent")
        bits.append(f"SMS → {phone}")

    if "email" in channels:
        if not email or "@customer.local" in email:
            raise BusinessRuleError("No real email for invoice — pass email or link a customer")
        await send_email(
            session,
            shop_id,
            to_email=email,
            subject=f"Invoice {sale.bill_no}",
            body=body,
            customer_id=sale.customer_id,
            meta={"kind": "invoice_resend", "bill_no": sale.bill_no},
        )
        email_sent = True
        bits.append(f"Email → {email}")

    if "whatsapp" in channels:
        if not phone:
            raise BusinessRuleError("No phone for WhatsApp")
        digits = "".join(ch for ch in phone if ch.isdigit())
        if digits.startswith("880"):
            target = digits
        elif digits.startswith("0"):
            target = f"88{digits}"
        elif len(digits) == 11:
            target = f"88{digits}"
        else:
            target = digits
        wa_url = f"https://wa.me/{target}?text={quote(body)}"
        bits.append("WhatsApp link ready")

    if not bits:
        raise BusinessRuleError("Pick at least one channel: sms, email, whatsapp")

    await session.commit()
    return SaleNotifyResponse(
        sms_sent=sms_sent,
        email_sent=email_sent,
        wa_url=wa_url,
        detail=" · ".join(bits),
    )


async def reprint_receipt(
    session: AsyncSession, shop_id: UUID, bill_no: str, user: User
) -> ReceiptResponse:
    sale = await session.scalar(
        select(Sale)
        .where(Sale.bill_no == bill_no, Sale.shop_id == shop_id)
        .options(selectinload(Sale.customer), selectinload(Sale.payments), selectinload(Sale.items))
    )
    if sale is None:
        raise NotFoundError("Sale not found")

    last = await session.scalar(
        select(ReceiptLog)
        .where(ReceiptLog.sale_id == sale.id)
        .order_by(ReceiptLog.created_at.desc())
        .limit(1)
    )
    payload: dict = dict(last.payload) if last and isinstance(last.payload, dict) else {
        "bill_no": sale.bill_no,
        "total": str(sale.total),
        "subtotal": str(sale.subtotal),
        "discount": str(sale.discount),
        "points_discount": str(getattr(sale, "points_discount", 0) or 0),
        "points_redeemed": int(getattr(sale, "points_redeemed", 0) or 0),
        "payments": [
            {"method": p.method.value if hasattr(p.method, "value") else str(p.method), "amount": str(p.amount)}
            for p in (sale.payments or [])
        ],
        "items": [
            {
                "variant_id": str(i.variant_id),
                "qty": str(i.qty),
                "unit_price": str(i.unit_price),
            }
            for i in (sale.items or [])
        ],
    }

    from app.models.shop import Shop

    shop_row = await session.get(Shop, shop_id)
    cust = sale.customer
    if shop_row is not None:
        payload.setdefault("shop_name", shop_row.name)
        payload.setdefault("shop_phone", shop_row.phone)
        geo_parts = [
            shop_row.address,
            getattr(shop_row, "union_name", None),
            getattr(shop_row, "upazila", None),
            getattr(shop_row, "district", None),
            getattr(shop_row, "division", None),
        ]
        geo_line = ", ".join(str(p).strip() for p in geo_parts if p and str(p).strip())
        if geo_line:
            payload.setdefault("shop_address", geo_line)
        payload.setdefault("shop_division", getattr(shop_row, "division", None))
        payload.setdefault("shop_district", getattr(shop_row, "district", None))
        payload.setdefault("shop_upazila", getattr(shop_row, "upazila", None))
        payload.setdefault("shop_union", getattr(shop_row, "union_name", None))
    if cust is not None:
        payload.setdefault("customer_name", cust.name)
        payload.setdefault("customer_phone", cust.phone)
        payload.setdefault("customer_email", cust.email)
        payload.setdefault("points_balance", int(cust.loyalty_points or 0))
    payload.setdefault("points_redeemed", int(getattr(sale, "points_redeemed", 0) or 0))
    payload.setdefault("points_discount", str(getattr(sale, "points_discount", 0) or 0))

    log = ReceiptLog(
        shop_id=shop_id,
        sale_id=sale.id,
        printed_by=user.id,
        is_copy=True,
        payload=payload,
    )
    session.add(log)
    await session.commit()
    await session.refresh(log)
    return ReceiptResponse(
        id=log.id,
        sale_id=log.sale_id,
        is_copy=log.is_copy,
        payload=log.payload,
        created_at=log.created_at,
    )


async def create_return(
    session: AsyncSession, shop_id: UUID, data: ReturnCreate, user: User
) -> ReturnResponse:
    sale = await session.scalar(
        select(Sale)
        .where(Sale.bill_no == data.bill_no, Sale.shop_id == shop_id)
        .options(selectinload(Sale.items), selectinload(Sale.payments))
    )
    if sale is None:
        raise NotFoundError("Sale not found")

    item = next((i for i in sale.items if i.id == data.sale_item_id), None)
    if item is None:
        raise NotFoundError("Sale item not found on this bill")

    already = await session.scalar(
        select(func.coalesce(func.sum(Return.qty), 0)).where(
            Return.shop_id == shop_id,
            Return.sale_item_id == item.id,
        )
    )
    already_qty = Decimal(already or 0)
    remaining = item.qty - already_qty
    if data.qty > remaining:
        raise BusinessRuleError(
            f"Cannot return more than sold (remaining {remaining})"
        )

    unit_net = item.unit_price - (item.discount / item.qty if item.qty else Decimal("0"))
    refund = data.refund_amount if data.refund_amount is not None else (unit_net * data.qty)
    if refund < 0:
        raise BusinessRuleError("Refund cannot be negative")

    ret = Return(
        shop_id=shop_id,
        sale_id=sale.id,
        sale_item_id=item.id,
        variant_id=item.variant_id,
        batch_id=item.batch_id,
        qty=data.qty,
        reason=data.reason,
        is_damaged=data.is_damaged,
        refund_amount=refund,
        user_id=user.id,
    )
    session.add(ret)
    await session.flush()

    # Good stock returns to inventory; damaged goods do not (already left stock at sale).
    if not data.is_damaged:
        session.add(
            StockMovement(
                shop_id=shop_id,
                variant_id=item.variant_id,
                batch_id=item.batch_id,
                movement_type=StockMovementType.customer_return,
                qty=data.qty,
                ref_type="return",
                ref_id=ret.id,
                user_id=user.id,
                branch_id=sale.branch_id,
            )
        )
    else:
        # Damaged/must-accept return → record as inventory loss (খরচ/ক্ষতি), no restock.
        from datetime import date as date_cls

        from app.models.expense import ShopExpense
        from app.models.product import Batch

        unit_cost = Decimal("0")
        if item.batch_id:
            batch = await session.get(Batch, item.batch_id)
            if batch is not None:
                unit_cost = Decimal(batch.cost_price or 0)
        loss_amount = (unit_cost * data.qty).quantize(Decimal("0.01"))
        if loss_amount <= 0:
            # Fallback to refund/net sell if cost unknown — still show in খরচ.
            loss_amount = refund.quantize(Decimal("0.01")) if refund > 0 else Decimal("0.01")
        variant = await session.scalar(
            select(ProductVariant)
            .where(ProductVariant.id == item.variant_id)
            .options(selectinload(ProductVariant.product))
        )
        pname = (
            f"{variant.product.name} · {variant.name}"
            if variant and variant.product
            else str(item.variant_id)[:8]
        )
        session.add(
            ShopExpense(
                shop_id=shop_id,
                category="inventory_loss",
                title=f"রিটার্ন নষ্ট · {sale.bill_no} · {pname}"[:200],
                amount=loss_amount,
                expense_date=date_cls.today(),
                payment_method=None,
                note=(data.reason or "damaged return").strip() or None,
                reason="damaged",
                variant_id=item.variant_id,
                qty=data.qty,
                unit_cost=unit_cost if unit_cost > 0 else (refund / data.qty if data.qty else None),
                created_by=user.id,
            )
        )

    # Refund money or cut customer due ("price minus").
    if refund > 0:
        from app.modules.money.service import apply_delta

        raw_method = (data.refund_method or "").strip().lower()
        sale_methods = [
            p.method
            for p in (sale.payments or [])
            if getattr(p, "payment_type", None) == PaymentType.sale
            or getattr(p, "payment_type", None) is None
        ]
        # Prefer explicit method; else first non-credit sale method; else cash.
        chosen: PaymentMethod | None = None
        if raw_method:
            try:
                chosen = PaymentMethod(raw_method)
            except ValueError as exc:
                raise BusinessRuleError(f"Invalid refund_method: {raw_method}") from exc
        else:
            for m in sale_methods:
                if m != PaymentMethod.credit:
                    chosen = m
                    break
            if chosen is None and sale_methods:
                chosen = PaymentMethod.credit
            if chosen is None:
                chosen = PaymentMethod.cash

        if chosen == PaymentMethod.credit:
            if not sale.customer_id:
                raise BusinessRuleError("Credit refund needs a customer on the bill")
            # Reduce খাতা due (counts as collection / due cut — no wallet out).
            session.add(
                Payment(
                    shop_id=shop_id,
                    payment_type=PaymentType.customer_collection,
                    customer_id=sale.customer_id,
                    sale_id=sale.id,
                    method=PaymentMethod.cash,
                    amount=refund,
                    user_id=user.id,
                    note=f"রিটার্ন · বাকি সমন্বয় {sale.bill_no}",
                )
            )
        else:
            await apply_delta(
                session,
                shop_id,
                method=chosen,
                delta=-refund,
                ref_type="sale_return",
                ref_id=ret.id,
                note=f"রিটার্ন রিফান্ড {sale.bill_no}",
                user_id=user.id,
            )

    await session.commit()
    await session.refresh(ret)
    return await _return_response(session, ret)


async def _return_response(session: AsyncSession, ret: Return) -> ReturnResponse:
    sale = await session.get(Sale, ret.sale_id)
    variant = await session.scalar(
        select(ProductVariant)
        .where(ProductVariant.id == ret.variant_id)
        .options(selectinload(ProductVariant.product))
    )
    product_name = None
    variant_name = None
    if variant is not None:
        variant_name = variant.name
        product_name = variant.product.name if variant.product else None
    base = ReturnResponse.model_validate(ret)
    return base.model_copy(
        update={
            "bill_no": sale.bill_no if sale else None,
            "product_name": product_name,
            "variant_name": variant_name,
        }
    )


async def list_returns(
    session: AsyncSession, shop_id: UUID, *, limit: int = 50
) -> list[ReturnResponse]:
    rows = (
        await session.scalars(
            select(Return)
            .where(Return.shop_id == shop_id)
            .order_by(Return.created_at.desc())
            .limit(limit)
        )
    ).all()
    return [await _return_response(session, r) for r in rows]
