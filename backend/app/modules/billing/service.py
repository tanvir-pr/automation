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
from app.modules.billing.schemas import (
    BillingOverview,
    CheckoutResponse,
    InvoiceResponse,
    PlanResponse,
    UsageSummaryLine,
)
from app.modules.billing.usage import current_billing_month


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

    return BillingOverview(
        shop_id=shop.id,
        shop_name=shop.name,
        status=shop.status.value,
        is_comped=shop.is_comped,
        free_until=shop.free_until,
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
        gateway_ref=f"SIM-{uuid4().hex[:12].upper()}",
        status=PaymentOrderStatus.pending,
    )
    session.add(order)
    if inv.status == InvoiceStatus.draft:
        inv.status = InvoiceStatus.open
    await session.commit()
    await session.refresh(order)

    # Sandbox stub — real SSLCommerz session API later
    checkout_url = f"/billing/pay-sandbox?order_id={order.id}"
    return CheckoutResponse(
        payment_order_id=order.id,
        gateway=gateway,
        amount_bdt=order.amount_bdt,
        status=order.status.value,
        checkout_url=checkout_url,
        message="Sandbox checkout ready. Confirm payment to mark invoice paid.",
    )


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
    if order.status == PaymentOrderStatus.paid:
        if order.invoice_id:
            return await get_invoice(session, shop.id, order.invoice_id)
        raise BusinessRuleError("Already paid")

    order.status = PaymentOrderStatus.paid
    order.raw_callback = {"mode": "sandbox", "at": datetime.now(UTC).isoformat()}
    inv = None
    if order.invoice_id:
        inv = await session.get(Invoice, order.invoice_id)
        if inv:
            inv.status = InvoiceStatus.paid
            inv.paid_at = datetime.now(UTC)
            shop_row = await session.get(Shop, shop.id)
            if shop_row and shop_row.status in (ShopStatus.past_due, ShopStatus.trial):
                shop_row.status = ShopStatus.active
    await session.commit()
    if inv is None:
        raise BusinessRuleError("No invoice on payment order")
    await session.refresh(inv, attribute_names=["lines"])
    return InvoiceResponse.model_validate(inv)


async def change_plan(session: AsyncSession, shop: Shop, plan_code: str) -> BillingOverview:
    plan = await session.scalar(select(Plan).where(Plan.code == plan_code, Plan.is_active.is_(True)))
    if plan is None:
        raise NotFoundError("Plan not found")
    shop.plan_id = plan.id
    await session.commit()
    await session.refresh(shop)
    return await get_overview(session, shop)
