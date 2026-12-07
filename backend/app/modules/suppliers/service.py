from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRuleError, NotFoundError
from app.models.enums import PaymentMethod, PaymentType
from app.models.sales import Payment
from app.models.supplier import PurchaseInvoice, Supplier
from app.models.user import User
from app.modules.customers.schemas import PartyLedgerEntry
from app.modules.suppliers.schemas import (
    SupplierCreate,
    SupplierPaymentCreate,
    SupplierPaymentResponse,
    SupplierResponse,
)


async def get_supplier_due(
    session: AsyncSession, shop_id: UUID, supplier_id: UUID
) -> Decimal:
    purchased = await session.scalar(
        select(func.coalesce(func.sum(PurchaseInvoice.total_amount), 0)).where(
            PurchaseInvoice.shop_id == shop_id,
            PurchaseInvoice.supplier_id == supplier_id,
        )
    )
    paid = await session.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.shop_id == shop_id,
            Payment.supplier_id == supplier_id,
            Payment.payment_type == PaymentType.supplier_payment,
        )
    )
    return Decimal(purchased or 0) - Decimal(paid or 0)


async def _to_response(
    session: AsyncSession, shop_id: UUID, supplier: Supplier
) -> SupplierResponse:
    due = await get_supplier_due(session, shop_id, supplier.id)
    base = SupplierResponse.model_validate(supplier)
    return base.model_copy(update={"current_due": due})


async def create_supplier(
    session: AsyncSession, shop_id: UUID, data: SupplierCreate
) -> SupplierResponse:
    supplier = Supplier(
        shop_id=shop_id,
        name=data.name.strip(),
        phone=data.phone,
        address=data.address,
    )
    session.add(supplier)
    await session.commit()
    await session.refresh(supplier)
    return await _to_response(session, shop_id, supplier)


async def list_suppliers(session: AsyncSession, shop_id: UUID) -> list[SupplierResponse]:
    rows = (
        await session.scalars(
            select(Supplier).where(Supplier.shop_id == shop_id).order_by(Supplier.name)
        )
    ).all()
    return [await _to_response(session, shop_id, s) for s in rows]


async def supplier_ledger(
    session: AsyncSession, shop_id: UUID, supplier_id: UUID
) -> list[PartyLedgerEntry]:
    supplier = await session.scalar(
        select(Supplier).where(Supplier.id == supplier_id, Supplier.shop_id == shop_id)
    )
    if supplier is None:
        raise NotFoundError("Supplier not found")

    purchases = (
        await session.scalars(
            select(PurchaseInvoice)
            .where(
                PurchaseInvoice.shop_id == shop_id,
                PurchaseInvoice.supplier_id == supplier_id,
            )
            .order_by(PurchaseInvoice.created_at.asc())
        )
    ).all()
    payments = (
        await session.scalars(
            select(Payment)
            .where(
                Payment.shop_id == shop_id,
                Payment.supplier_id == supplier_id,
                Payment.payment_type == PaymentType.supplier_payment,
            )
            .order_by(Payment.created_at.asc())
        )
    ).all()

    events: list[tuple] = []
    for p in purchases:
        events.append((p.created_at, p.id, "purchase", "কেনা", Decimal(p.total_amount), None, None))
    for pay in payments:
        events.append(
            (
                pay.created_at,
                pay.id,
                "payment",
                "পেমেন্ট",
                -Decimal(pay.amount),
                pay.method.value if pay.method else None,
                pay.note,
            )
        )
    events.sort(key=lambda x: (x[0], str(x[1])))

    balance = Decimal("0")
    entries: list[PartyLedgerEntry] = []
    for created_at, eid, kind, label, amount, method, note in events:
        balance += amount
        entries.append(
            PartyLedgerEntry(
                id=eid,
                kind=kind,
                label=label,
                bill_no=None,
                method=method,
                amount=amount,
                balance_after=balance,
                created_at=created_at,
                note=note,
            )
        )
    entries.reverse()
    return entries


async def pay_supplier(
    session: AsyncSession, shop_id: UUID, supplier_id: UUID, data: SupplierPaymentCreate, user: User
) -> SupplierPaymentResponse:
    supplier = await session.scalar(
        select(Supplier).where(Supplier.id == supplier_id, Supplier.shop_id == shop_id)
    )
    if supplier is None:
        raise NotFoundError("Supplier not found")
    try:
        method = PaymentMethod(data.method)
    except ValueError as exc:
        raise BusinessRuleError("Invalid payment method") from exc

    payment = Payment(
        shop_id=shop_id,
        payment_type=PaymentType.supplier_payment,
        supplier_id=supplier_id,
        purchase_invoice_id=data.purchase_invoice_id,
        method=method,
        amount=data.amount,
        txn_id=data.txn_id,
        user_id=user.id,
        note=data.note,
    )
    session.add(payment)
    await session.flush()
    from app.modules.money.service import apply_delta

    await apply_delta(
        session,
        shop_id,
        method=method,
        delta=-Decimal(data.amount),
        ref_type="supplier_payment",
        ref_id=payment.id,
        note=data.note or f"Supplier pay {supplier.name}",
        user_id=user.id,
    )
    await session.commit()
    await session.refresh(payment)
    return SupplierPaymentResponse(
        id=payment.id,
        supplier_id=supplier_id,
        amount=payment.amount,
        purchase_invoice_id=payment.purchase_invoice_id,
        method=payment.method.value,
        txn_id=payment.txn_id,
        created_at=payment.created_at,
    )