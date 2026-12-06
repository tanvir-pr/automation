from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import BusinessRuleError, NotFoundError
from app.models.billing import Invoice, InvoiceLine, PaymentOrder, Plan, UsageEvent
from app.models.enums import InvoiceStatus, PaymentOrderStatus, ShopStatus, UsageKind
from app.models.shop import Shop
from app.modules.billing.entitlements import effective_features, shop_access_active
from app.modules.billing.schemas import (
    BillingOverview,
    CheckoutResponse,
    FeatureFlags,
    InvoiceResponse,
    PlanResponse,
    UsageSummaryLine,
)
from app.modules.billing.usage import current_billing_month


def _days_remaining(shop: Shop) -> int | None:
    from datetime import UTC, datetime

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
    return max(0, int((end - datetime.now(UTC)).total_seconds() // 86400))


async def list_plans(session: AsyncSession) -> list[PlanResponse]:
    rows = (
        await session.scalars(select(Plan).where(Plan.is_active.is_(True)).order_by(Plan.monthly_fee_bdt))
    ).all()
    return [PlanResponse.model_validate(p) for p in rows]


async def _usage_totals(
    session: AsyncSession, shop_id: UUID, billing_month: str
) -> dict[UsageKind, tuple[Decimal, Decimal]]:
    rows = await session.execute(
        select(
            UsageEvent.kind,
            func.coalesce(func.sum(UsageEvent.quantity), 0),
            func.coalesce(func.sum(UsageEvent.amount_bdt), 0),
        )
        .where(UsageEvent.shop_id == shop_id, UsageEvent.billing_month == billing_month)
        .group_by(UsageEvent.kind)
    )
    out: dict[UsageKind, tuple[Decimal, Decimal]] = {}
    for kind, qty, amt in rows.all():
        out[kind] = (Decimal(str(qty)), Decimal(str(amt)))
    return out


def _billable_for_kind(
    kind: UsageKind, qty: Decimal, list_amt: Decimal, plan: Plan | None
) -> tuple[int, Decimal, Decimal]:
    if plan is None:
        return 0, qty, list_amt
    if kind == UsageKind.sms:
        included = plan.sms_included
        rate = plan.sms_overage_rate_bdt
    elif kind == UsageKind.llm:
        included = plan.llm_requests_included
        rate = plan.llm_overage_rate_bdt
    else:
        return 0, qty, list_amt
    billable_qty = max(Decimal("0"), qty - Decimal(included))
    return included, billable_qty, (billable_qty * rate).quantize(Decimal("0.01"))


async def get_overview(session: AsyncSession, shop: Shop, month: str | None = None) -> BillingOverview:
    billing_month = month or current_billing_month()
    plan = await session.get(Plan, shop.plan_id) if shop.plan_id else None
    totals = await _usage_totals(session, shop.id, billing_month)

    usage_lines: list[UsageSummaryLine] = []
    usage_bill = Decimal("0.00")
    for kind in (UsageKind.sms, UsageKind.llm, UsageKind.other):
        qty, list_amt = totals.get(kind, (Decimal("0"), Decimal("0")))
        included, billable_qty, billable_amt = _billable_for_kind(kind, qty, list_amt, plan)
        if shop.is_comped or shop.status == ShopStatus.free:
            billable_qty = Decimal("0")
            billable_amt = Decimal("0.00")
        usage_lines.append(
            UsageSummaryLine(
                kind=kind.value,
                quantity=qty,
                list_amount_bdt=list_amt,
                billable_quantity=billable_qty,
                billable_amount_bdt=billable_amt,
                included=included,
            )
        )
        usage_bill += billable_amt

    base = plan.monthly_fee_bdt if plan and not (shop.is_comped or shop.status == ShopStatus.free) else Decimal("0")
    # Trial shops: show estimate but note status
    if shop.status == ShopStatus.trial and not shop.is_comped:
        base = plan.monthly_fee_bdt if plan else Decimal("0")

    open_inv = await session.scalar(
        select(Invoice)
        .where(
            Invoice.shop_id == shop.id,
            Invoice.status.in_([InvoiceStatus.open, InvoiceStatus.past_due]),
        )
        .order_by(Invoice.created_at.desc())
        .limit(1)
    )

    feats = FeatureFlags(
        pos=shop.feature_pos,
        ai_chat=shop.feature_ai_chat,
        rag=shop.feature_rag,
        sms=shop.feature_sms,
        mobile=shop.feature_mobile,
        storefront=shop.feature_storefront,
    )
    return BillingOverview(
        shop_id=shop.id,
        shop_name=shop.name,
        status=shop.status.value,
        is_comped=shop.is_comped,
        free_until=shop.free_until,
        access_ends_at=shop.access_ends_at or shop.trial_ends_at,
        access_active=shop_access_active(shop),
        days_remaining=_days_remaining(shop),
        features=feats,
        features_effective=FeatureFlags(**effective_features(shop)),
        plan=PlanResponse.model_validate(plan) if plan else None,
        billing_month=billing_month,
        usage=usage_lines,
        estimated_base_bdt=base,
        estimated_usage_bdt=usage_bill,
        estimated_total_bdt=(base + usage_bill).quantize(Decimal("0.01")),
        open_invoice_id=open_inv.id if open_inv else None,
        open_invoice_total_bdt=open_inv.total_bdt if open_inv else None,
        open_invoice_status=open_inv.status.value if open_inv else None,
        open_invoice_due_date=open_inv.due_date if open_inv else None,
    )


async def list_invoices(session: AsyncSession, shop_id: UUID) -> list[InvoiceResponse]:
    rows = (
        await session.scalars(
            select(Invoice)
            .options(selectinload(Invoice.lines))
            .where(Invoice.shop_id == shop_id)
            .order_by(Invoice.billing_month.desc())
        )
    ).all()
    return [InvoiceResponse.model_validate(i) for i in rows]


async def get_invoice(session: AsyncSession, shop_id: UUID, invoice_id: UUID) -> InvoiceResponse:
    inv = await session.scalar(
        select(Invoice)
        .options(selectinload(Invoice.lines))
        .where(Invoice.id == invoice_id, Invoice.shop_id == shop_id)
    )
    if inv is None:
        raise NotFoundError("Invoice not found")
    return InvoiceResponse.model_validate(inv)


async def generate_month_invoice(
    session: AsyncSession, shop: Shop, billing_month: str | None = None
) -> InvoiceResponse:
    if shop.is_comped or shop.status == ShopStatus.free:
        raise BusinessRuleError("Comped/free shops are not invoiced")

    month = billing_month or current_billing_month()
    existing = await session.scalar(
        select(Invoice).where(Invoice.shop_id == shop.id, Invoice.billing_month == month)
    )
    if existing and existing.status == InvoiceStatus.paid:
        raise BusinessRuleError("Invoice already paid for this month")
    if existing and existing.status in (InvoiceStatus.open, InvoiceStatus.past_due):
        await session.refresh(existing, attribute_names=["lines"])
        return InvoiceResponse.model_validate(existing)

    plan = await session.get(Plan, shop.plan_id) if shop.plan_id else None
    totals = await _usage_totals(session, shop.id, month)
    lines: list[InvoiceLine] = []
    subtotal = Decimal("0.00")

    if plan and plan.monthly_fee_bdt > 0:
        lines.append(
            InvoiceLine(
                id=uuid4(),
                description=f"{plan.name} plan — {month}",
                quantity=Decimal("1"),
                unit_price_bdt=plan.monthly_fee_bdt,
                amount_bdt=plan.monthly_fee_bdt,
                kind="plan",
            )
        )
        subtotal += plan.monthly_fee_bdt

    for kind in (UsageKind.sms, UsageKind.llm):
        qty, list_amt = totals.get(kind, (Decimal("0"), Decimal("0")))
        included, billable_qty, billable_amt = _billable_for_kind(kind, qty, list_amt, plan)
        if billable_qty <= 0:
            continue
        rate = plan.sms_overage_rate_bdt if kind == UsageKind.sms and plan else (
            plan.llm_overage_rate_bdt if plan else Decimal("0")
        )
        lines.append(
            InvoiceLine(
                id=uuid4(),
                description=f"{kind.value.upper()} overage ({billable_qty} beyond {included} included)",
                quantity=billable_qty,
                unit_price_bdt=rate,
                amount_bdt=billable_amt,
                kind=kind.value,
            )
        )
        subtotal += billable_amt

    if not lines:
        raise BusinessRuleError("Nothing to invoice for this month")

    due = date.today() + timedelta(days=settings.BILLING_DUE_DAYS)
    if existing:
        # refresh draft
        for old in list(existing.lines):
            await session.delete(old)
        existing.lines = lines
        existing.subtotal_bdt = subtotal
        existing.total_bdt = subtotal
        existing.status = InvoiceStatus.open
        existing.due_date = due
        inv = existing
    else:
        inv = Invoice(
            id=uuid4(),
            shop_id=shop.id,
            billing_month=month,
            status=InvoiceStatus.open,
            subtotal_bdt=subtotal,
            total_bdt=subtotal,
            due_date=due,
            lines=lines,
        )
        session.add(inv)

    await session.commit()
    await session.refresh(inv, attribute_names=["lines"])
    return InvoiceResponse.model_validate(inv)


async def create_checkout(
    session: AsyncSession, shop: Shop, invoice_id: UUID, gateway: str = "sslcommerz"
) -> CheckoutResponse:
    from app.integrations.payments.sslcommerz import init_payment, make_tran_id

    inv = await session.scalar(
        select(Invoice).where(Invoice.id == invoice_id, Invoice.shop_id == shop.id)
    )
    if inv is None:
        raise NotFoundError("Invoice not found")
    if inv.status == InvoiceStatus.paid:
        raise BusinessRuleError("Invoice already paid")
    if inv.status not in (InvoiceStatus.open, InvoiceStatus.past_due, InvoiceStatus.draft):
        raise BusinessRuleError("Invoice is not payable")

    order = PaymentOrder(
        id=uuid4(),
        shop_id=shop.id,
        invoice_id=inv.id,
        amount_bdt=inv.total_bdt,
        gateway=gateway,
        gateway_ref=None,
        status=PaymentOrderStatus.pending,
    )
    session.add(order)
    if inv.status == InvoiceStatus.draft:
        inv.status = InvoiceStatus.open
    await session.flush()

    tran_id = make_tran_id(order.id)
    order.gateway_ref = tran_id
    api = settings.API_PUBLIC_URL.rstrip("/")
    fe = settings.FRONTEND_URL.rstrip("/")
    ssl = await init_payment(
        amount_bdt=float(inv.total_bdt),
        tran_id=tran_id,
        success_url=f"{fe}/billing?paid=1",
        fail_url=f"{fe}/billing?paid=0",
        cancel_url=f"{fe}/billing?paid=0",
        ipn_url=f"{api}/api/v1/billing/sslcommerz/ipn",
        cus_name=shop.name,
        cus_email=shop.billing_email or "billing@example.com",
        cus_phone=shop.phone or "01700000000",
        product_name=f"Dokan invoice {inv.billing_month}",
    )
    await session.commit()
    await session.refresh(order)

    gateway_url = ssl.get("GatewayPageURL") or ssl.get("redirectGatewayURL")
    if gateway_url:
        return CheckoutResponse(
            payment_order_id=order.id,
            gateway=gateway,
            amount_bdt=order.amount_bdt,
            status=order.status.value,
            checkout_url=str(gateway_url),
            message="Redirect to SSLCommerz to complete payment.",
        )

    # No credentials / API failure → local sandbox confirm path
    return CheckoutResponse(
        payment_order_id=order.id,
        gateway=gateway,
        amount_bdt=order.amount_bdt,
        status=order.status.value,
        checkout_url=f"{fe}/billing?sandbox_order={order.id}",
        message=ssl.get("failedreason")
        or "SSLCommerz not configured — use sandbox confirm in the portal.",
    )


async def mark_order_paid(
    session: AsyncSession,
    *,
    tran_id: str | None = None,
    payment_order_id: UUID | None = None,
    raw: dict | None = None,
) -> InvoiceResponse:
    stmt = select(PaymentOrder)
    if payment_order_id:
        stmt = stmt.where(PaymentOrder.id == payment_order_id)
    elif tran_id:
        stmt = stmt.where(PaymentOrder.gateway_ref == tran_id)
    else:
        raise BusinessRuleError("Missing payment reference")
    order = await session.scalar(stmt)
    if order is None:
        raise NotFoundError("Payment order not found")
    if order.status == PaymentOrderStatus.paid and order.invoice_id:
        return await get_invoice(session, order.shop_id, order.invoice_id)

    order.status = PaymentOrderStatus.paid
    order.raw_callback = raw or {"marked": True}
    inv = await session.get(Invoice, order.invoice_id) if order.invoice_id else None
    if inv:
        inv.status = InvoiceStatus.paid
        inv.paid_at = datetime.now(UTC)
        shop_row = await session.get(Shop, order.shop_id)
        if shop_row and shop_row.status in (ShopStatus.past_due, ShopStatus.trial):
            shop_row.status = ShopStatus.active
        # Paying renews access by one month
        if shop_row:
            from datetime import UTC, datetime, timedelta

            now = datetime.now(UTC)
            base = shop_row.access_ends_at or shop_row.trial_ends_at or now
            if base.tzinfo is None:
                base = base.replace(tzinfo=UTC)
            if base < now:
                base = now
            shop_row.access_ends_at = base + timedelta(days=settings.DEFAULT_TRIAL_DAYS)
            shop_row.trial_ends_at = shop_row.access_ends_at
        # Receipt email (best-effort)
        if shop_row and shop_row.billing_email:
            try:
                from app.integrations.notify.email import send_email

                await send_email(
                    session,
                    shop_row.id,
                    to_email=shop_row.billing_email,
                    subject=f"Payment received — {inv.billing_month}",
                    body=(
                        f"We received ৳{inv.total_bdt} for invoice {inv.billing_month}.\n"
                        f"Shop: {shop_row.name}\nThank you."
                    ),
                    meta={"kind": "payment_receipt", "invoice_id": str(inv.id)},
                )
            except Exception:  # noqa: BLE001
                pass
    await session.commit()
    if inv is None:
        raise BusinessRuleError("No invoice on payment order")
    await session.refresh(inv, attribute_names=["lines"])
    return InvoiceResponse.model_validate(inv)


async def confirm_sandbox_payment(
    session: AsyncSession, shop: Shop, payment_order_id: UUID
) -> InvoiceResponse:
    order = await session.scalar(
        select(PaymentOrder).where(
            PaymentOrder.id == payment_order_id, PaymentOrder.shop_id == shop.id
        )
    )
    if order is None:
        raise NotFoundError("Payment order not found")
    return await mark_order_paid(
        session,
        payment_order_id=order.id,
        raw={"mode": "sandbox", "at": datetime.now(UTC).isoformat()},
    )


async def change_plan(session: AsyncSession, shop: Shop, plan_code: str) -> BillingOverview:
    plan = await session.scalar(select(Plan).where(Plan.code == plan_code, Plan.is_active.is_(True)))
    if plan is None:
        raise NotFoundError("Plan not found")
    shop.plan_id = plan.id
    await session.commit()
    await session.refresh(shop)
    return await get_overview(session, shop)
