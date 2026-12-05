import secrets
from decimal import Decimal
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRuleError, ConflictError, NotFoundError
from app.models.customer import Customer
from app.models.enums import PaymentMethod, PaymentType, SmsPurpose
from app.models.sales import Payment, Sale
from app.models.user import User
from app.modules.customers.schemas import (
    LOYALTY_MIN_REDEEM,
    LOYALTY_POINTS_PER_1000,
    CollectionCreate,
    CustomerCreate,
    CustomerHistoryItem,
    CustomerNotifyRequest,
    CustomerNotifyResponse,
    CustomerResponse,
    CustomerUpdate,
    DueReminderResponse,
    PartyLedgerEntry,
)


def normalize_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    cleaned = phone.strip()
    return cleaned or None


def normalize_email(email: str | None) -> str | None:
    if not email:
        return None
    cleaned = email.strip().lower()
    return cleaned or None


def points_earned_for_amount(amount: Decimal) -> int:
    """৳1000 → 5 points (proportional, floored)."""
    if amount <= 0:
        return 0
    return int((amount * LOYALTY_POINTS_PER_1000) / Decimal("1000"))


async def get_customer_due(
    session: AsyncSession, shop_id: UUID, customer_id: UUID
) -> Decimal:
    credited = await session.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.shop_id == shop_id,
            Payment.customer_id == customer_id,
            or_(
                and_(
                    Payment.payment_type == PaymentType.sale,
                    Payment.method == PaymentMethod.credit,
                ),
                Payment.payment_type == PaymentType.opening_balance,
            ),
        )
    )
    collected = await session.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.shop_id == shop_id,
            Payment.customer_id == customer_id,
            Payment.payment_type == PaymentType.customer_collection,
        )
    )
    return Decimal(credited or 0) - Decimal(collected or 0)


async def ensure_due_token(session: AsyncSession, customer: Customer) -> str:
    if not customer.due_token:
        customer.due_token = secrets.token_urlsafe(18)
        await session.commit()
        await session.refresh(customer)
    return customer.due_token


async def _to_response(
    session: AsyncSession, shop_id: UUID, customer: Customer
) -> CustomerResponse:
    due = await get_customer_due(session, shop_id, customer.id)
    base = CustomerResponse.model_validate(customer)
    return base.model_copy(update={"current_due": due})


async def create_customer(
    session: AsyncSession, shop_id: UUID, data: CustomerCreate
) -> CustomerResponse:
    customer = Customer(
        shop_id=shop_id,
        name=data.name.strip(),
        phone=normalize_phone(data.phone) or data.phone.strip(),
        email=normalize_email(data.email) or data.email.strip().lower(),
        area=data.area,
        division=(data.division or "").strip() or None,
        district=(data.district or "").strip() or None,
        upazila=(data.upazila or "").strip() or None,
        credit_limit=data.credit_limit,
        offer_opt_in=data.offer_opt_in,
        loyalty_points=0,
        due_token=secrets.token_urlsafe(18),
    )
    session.add(customer)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Phone or email already registered") from exc

    opening = Decimal(data.opening_due or 0)
    if opening > 0:
        session.add(
            Payment(
                shop_id=shop_id,
                payment_type=PaymentType.opening_balance,
                customer_id=customer.id,
                method=PaymentMethod.credit,
                amount=opening,
                note="খাতা ওপেনিং / paper due import",
            )
        )
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Phone or email already registered") from exc
    await session.refresh(customer)
    return await _to_response(session, shop_id, customer)


async def list_customers(
    session: AsyncSession, shop_id: UUID, area: str | None = None
) -> list[CustomerResponse]:
    stmt = select(Customer).where(Customer.shop_id == shop_id).order_by(Customer.name)
    if area:
        stmt = stmt.where(Customer.area == area)
    rows = (await session.scalars(stmt)).all()
    return [await _to_response(session, shop_id, c) for c in rows]


async def get_customer(
    session: AsyncSession, shop_id: UUID, customer_id: UUID
) -> CustomerResponse:
    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")
    return await _to_response(session, shop_id, customer)


async def _find_by_contacts(
    session: AsyncSession,
    shop_id: UUID,
    *,
    phone: str | None,
    email: str | None,
) -> Customer | None:
    phone = normalize_phone(phone)
    email = normalize_email(email)
    if not phone and not email:
        return None

    by_phone = (
        await session.scalar(
            select(Customer).where(Customer.shop_id == shop_id, Customer.phone == phone)
        )
        if phone
        else None
    )
    by_email = (
        await session.scalar(
            select(Customer).where(Customer.shop_id == shop_id, Customer.email == email)
        )
        if email
        else None
    )

    if by_phone and by_email and by_phone.id != by_email.id:
        raise ConflictError(
            "Phone and email belong to different customers — use one contact to look up"
        )
    return by_phone or by_email


async def _attach_contacts(
    session: AsyncSession,
    shop_id: UUID,
    customer: Customer,
    *,
    phone: str | None,
    email: str | None,
) -> None:
    phone = normalize_phone(phone)
    email = normalize_email(email)
    if phone and customer.phone != phone:
        taken = await session.scalar(
            select(Customer.id).where(
                Customer.shop_id == shop_id,
                Customer.phone == phone,
                Customer.id != customer.id,
            )
        )
        if taken:
            raise ConflictError("That phone belongs to another customer")
        customer.phone = phone
    if email and customer.email != email:
        taken = await session.scalar(
            select(Customer.id).where(
                Customer.shop_id == shop_id,
                Customer.email == email,
                Customer.id != customer.id,
            )
        )
        if taken:
            raise ConflictError("That email belongs to another customer")
        customer.email = email


async def lookup_customer(
    session: AsyncSession,
    shop_id: UUID,
    *,
    phone: str | None = None,
    email: str | None = None,
) -> CustomerResponse | None:
    """Find by phone or email. Merges the other contact onto the same row when free."""
    customer = await _find_by_contacts(session, shop_id, phone=phone, email=email)
    if customer is None:
        return None
    await _attach_contacts(session, shop_id, customer, phone=phone, email=email)
    await session.commit()
    await session.refresh(customer)
    return await _to_response(session, shop_id, customer)


async def resolve_customer_for_sale(
    session: AsyncSession,
    shop_id: UUID,
    *,
    customer_id: UUID | None,
    phone: str | None,
    email: str | None,
    name: str | None = None,
) -> Customer | None:
    """
    Attach sale to one customer.
    Lookup by id / phone / email; create only when both phone + email are present.
    """
    phone = normalize_phone(phone)
    email = normalize_email(email)

    if customer_id is not None:
        customer = await session.scalar(
            select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
        )
        if customer is None:
            raise NotFoundError("Customer not found")
        await _attach_contacts(session, shop_id, customer, phone=phone, email=email)
        await session.flush()
        return customer

    if not phone and not email:
        return None

    customer = await _find_by_contacts(session, shop_id, phone=phone, email=email)
    if customer is not None:
        await _attach_contacts(session, shop_id, customer, phone=phone, email=email)
        await session.flush()
        return customer

    # New customer — both contacts required so phone+email never become two users
    if not phone or not email:
        return None

    display = (name or "").strip() or f"Customer {phone}"
    customer = Customer(
        shop_id=shop_id,
        name=display,
        phone=phone,
        email=email,
        credit_limit=Decimal("0"),
        offer_opt_in=False,
        loyalty_points=0,
    )
    session.add(customer)
    try:
        await session.flush()
    except IntegrityError as exc:
        raise ConflictError("Phone or email already registered") from exc
    return customer


async def update_customer(
    session: AsyncSession, shop_id: UUID, customer_id: UUID, data: CustomerUpdate
) -> CustomerResponse:
    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")
    payload = data.model_dump(exclude_unset=True)
    for key, value in payload.items():
        setattr(customer, key, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Phone or email already registered") from exc
    await session.refresh(customer)
    return await _to_response(session, shop_id, customer)


async def customer_history(
    session: AsyncSession, shop_id: UUID, customer_id: UUID
) -> list[CustomerHistoryItem]:
    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")
    sales = (
        await session.scalars(
            select(Sale)
            .where(Sale.shop_id == shop_id, Sale.customer_id == customer_id)
            .order_by(Sale.created_at.desc())
        )
    ).all()
    return [
        CustomerHistoryItem(
            sale_id=s.id,
            bill_no=s.bill_no,
            total=s.total,
            created_at=s.created_at,
        )
        for s in sales
    ]


async def customer_ledger(
    session: AsyncSession, shop_id: UUID, customer_id: UUID
) -> list[PartyLedgerEntry]:
    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")

    payments = (
        await session.scalars(
            select(Payment)
            .where(
                Payment.shop_id == shop_id,
                Payment.customer_id == customer_id,
                or_(
                    and_(
                        Payment.payment_type == PaymentType.sale,
                        Payment.method == PaymentMethod.credit,
                    ),
                    Payment.payment_type == PaymentType.opening_balance,
                    Payment.payment_type == PaymentType.customer_collection,
                ),
            )
            .order_by(Payment.created_at.asc(), Payment.id.asc())
        )
    ).all()

    sale_ids = [p.sale_id for p in payments if p.sale_id]
    bill_by_sale: dict = {}
    if sale_ids:
        sales = (await session.scalars(select(Sale).where(Sale.id.in_(sale_ids)))).all()
        bill_by_sale = {s.id: s.bill_no for s in sales}

    balance = Decimal("0")
    entries: list[PartyLedgerEntry] = []
    for p in payments:
        if p.payment_type in (PaymentType.sale, PaymentType.opening_balance):
            delta = Decimal(p.amount)
            kind = "credit"
            label = "খাতা ওপেনিং" if p.payment_type == PaymentType.opening_balance else "বাকি সেল"
        else:
            delta = -Decimal(p.amount)
            kind = "collection"
            label = "কালেকশন"
        balance += delta
        entries.append(
            PartyLedgerEntry(
                id=p.id,
                kind=kind,
                label=label,
                bill_no=bill_by_sale.get(p.sale_id) if p.sale_id else None,
                method=p.method.value if p.method else None,
                amount=delta,
                balance_after=balance,
                created_at=p.created_at,
                note=p.note,
            )
        )
    entries.reverse()
    return entries


async def _open_credit_buckets(
    session: AsyncSession, shop_id: UUID, customer_id: UUID
) -> list[tuple[UUID | None, str | None, Decimal]]:
    """Oldest-first unpaid credit: (sale_id, bill_no, unpaid). Opening balance first."""
    credits = (
        await session.scalars(
            select(Payment)
            .where(
                Payment.shop_id == shop_id,
                Payment.customer_id == customer_id,
                or_(
                    and_(
                        Payment.payment_type == PaymentType.sale,
                        Payment.method == PaymentMethod.credit,
                    ),
                    Payment.payment_type == PaymentType.opening_balance,
                ),
            )
            .order_by(Payment.created_at.asc(), Payment.id.asc())
        )
    ).all()
    sale_ids = [p.sale_id for p in credits if p.sale_id]
    bill_by_sale: dict[UUID, str] = {}
    if sale_ids:
        sales = (await session.scalars(select(Sale).where(Sale.id.in_(sale_ids)))).all()
        bill_by_sale = {s.id: s.bill_no for s in sales}

    collected_by_sale: dict[UUID | None, Decimal] = {}
    collected_rows = (
        await session.scalars(
            select(Payment).where(
                Payment.shop_id == shop_id,
                Payment.customer_id == customer_id,
                Payment.payment_type == PaymentType.customer_collection,
            )
        )
    ).all()
    for c in collected_rows:
        key = c.sale_id
        collected_by_sale[key] = collected_by_sale.get(key, Decimal("0")) + Decimal(c.amount)

    # Unallocated collections (legacy) eat opening/oldest after sale-linked amounts
    unallocated = collected_by_sale.get(None, Decimal("0"))

    buckets: list[tuple[UUID | None, str | None, Decimal]] = []
    for p in credits:
        key = p.sale_id
        linked = collected_by_sale.get(key, Decimal("0")) if key else Decimal("0")
        unpaid = Decimal(p.amount) - linked
        if key is None and unallocated > 0:
            take = min(unpaid, unallocated)
            unpaid -= take
            unallocated -= take
        if unpaid > 0:
            bill = bill_by_sale.get(key) if key else "OPENING"
            buckets.append((key, bill, unpaid))
    return buckets


async def collect_due(
    session: AsyncSession, shop_id: UUID, customer_id: UUID, data: CollectionCreate, user: User
) -> CustomerResponse:
    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")
    due = await get_customer_due(session, shop_id, customer_id)
    if data.amount > due:
        raise BusinessRuleError(f"Collection exceeds due ({due})")
    try:
        method = PaymentMethod(data.method)
    except ValueError as exc:
        raise BusinessRuleError("Invalid payment method") from exc
    if method == PaymentMethod.credit:
        raise BusinessRuleError("Collection cannot use credit method")

    remaining = Decimal(data.amount)
    buckets = await _open_credit_buckets(session, shop_id, customer_id)
    applied: list[str] = []
    first_payment_id: UUID | None = None
    for sale_id, bill, unpaid in buckets:
        if remaining <= 0:
            break
        take = min(remaining, unpaid)
        note_parts = [data.note] if data.note else []
        note_parts.append(f"FIFO→{bill or 'due'}")
        pay = Payment(
            shop_id=shop_id,
            payment_type=PaymentType.customer_collection,
            customer_id=customer_id,
            sale_id=sale_id,
            method=method,
            amount=take,
            txn_id=data.txn_id if first_payment_id is None else None,
            user_id=user.id,
            note=" · ".join(note_parts),
        )
        session.add(pay)
        await session.flush()
        if first_payment_id is None:
            first_payment_id = pay.id
        applied.append(f"{bill}:{take}")
        remaining -= take

    if remaining > 0:
        # safety net — should not happen if due math matches buckets
        session.add(
            Payment(
                shop_id=shop_id,
                payment_type=PaymentType.customer_collection,
                customer_id=customer_id,
                method=method,
                amount=remaining,
                txn_id=data.txn_id if first_payment_id is None else None,
                user_id=user.id,
                note=data.note,
            )
        )

    from app.modules.money.service import apply_delta

    await apply_delta(
        session,
        shop_id,
        method=method,
        delta=Decimal(data.amount),
        ref_type="customer_collection",
        ref_id=customer_id,
        note=f"Due collect · {' · '.join(applied[:4])}",
        user_id=user.id,
    )

    await session.commit()
    return await _to_response(session, shop_id, customer)


async def apply_loyalty(
    customer: Customer,
    *,
    points_to_redeem: int,
    purchase_total_before_points: Decimal,
) -> tuple[int, int, Decimal]:
    """
    Returns (redeemed, earned, points_discount_taka).
    Redeem min 100; 1 point = ৳1. Earn after redeem on remaining payable.
    """
    redeem = max(0, int(points_to_redeem or 0))
    if redeem and redeem < LOYALTY_MIN_REDEEM:
        raise BusinessRuleError(f"Minimum redeem is {LOYALTY_MIN_REDEEM} points")
    if redeem > customer.loyalty_points:
        raise BusinessRuleError(
            f"Not enough points (have {customer.loyalty_points}, need {redeem})"
        )
    max_by_bill = int(purchase_total_before_points)
    if redeem > max_by_bill:
        raise BusinessRuleError("Cannot redeem more points than bill total")

    discount = Decimal(redeem)
    payable = purchase_total_before_points - discount
    earned = points_earned_for_amount(payable)

    customer.loyalty_points = customer.loyalty_points - redeem + earned
    return redeem, earned, discount


def _wa_url(phone: str, text: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if digits.startswith("880"):
        target = digits
    elif digits.startswith("0"):
        target = f"88{digits}"
    elif len(digits) == 11:
        target = f"88{digits}"
    else:
        target = digits
    from urllib.parse import quote

    return f"https://wa.me/{target}?text={quote(text)}"


def _due_message(name: str, due: Decimal) -> str:
    return (
        f"প্রিয় {name}, আপনার বাকি টাকা {due} টাকা। "
        f"অনুগ্রহ করে দোকানে পরিশোধ করুন।"
    )


async def send_due_reminders(
    session: AsyncSession,
    shop_id: UUID,
    *,
    send_sms_channel: bool = True,
    send_email_channel: bool = True,
) -> list[DueReminderResponse]:
    from app.integrations.notify import send_email, send_sms

    customers = (
        await session.scalars(select(Customer).where(Customer.shop_id == shop_id))
    ).all()
    results: list[DueReminderResponse] = []
    for customer in customers:
        due = await get_customer_due(session, shop_id, customer.id)
        if due <= 0:
            continue
        body = _due_message(customer.name, due)
        sms_sent = False
        email_sent = False
        sms_log_id = None

        if send_sms_channel and customer.phone:
            log = await send_sms(
                session,
                shop_id,
                purpose=SmsPurpose.due_reminder,
                to_phone=customer.phone,
                body=body,
                customer_id=customer.id,
                meta={"due": str(due)},
            )
            sms_sent = log.provider_status in ("sent", "mock_sent")
            sms_log_id = log.id

        if send_email_channel and customer.email and "@customer.local" not in customer.email:
            await send_email(
                session,
                shop_id,
                to_email=customer.email,
                subject=f"বাকি রিমাইন্ডার · ৳{due}",
                body=body,
                customer_id=customer.id,
                meta={"kind": "due_reminder", "due": str(due)},
            )
            email_sent = True

        if not sms_sent and not email_sent:
            continue

        results.append(
            DueReminderResponse(
                customer_id=customer.id,
                phone=customer.phone,
                email=customer.email,
                due=due,
                sms_log_id=sms_log_id,
                sms_sent=sms_sent,
                email_sent=email_sent,
                body=body,
            )
        )
    await session.commit()
    return results


async def notify_customer(
    session: AsyncSession,
    shop_id: UUID,
    customer_id: UUID,
    data: CustomerNotifyRequest,
) -> CustomerNotifyResponse:
    from app.integrations.notify import send_email, send_sms

    customer = await session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.shop_id == shop_id)
    )
    if customer is None:
        raise NotFoundError("Customer not found")

    channels = set(data.channels or ["sms"])
    if data.kind == "due":
        due = await get_customer_due(session, shop_id, customer.id)
        if due <= 0:
            raise BusinessRuleError("Customer has no outstanding due")
        body = data.message.strip() if data.message else _due_message(customer.name, due)
        subject = data.subject or f"বাকি রিমাইন্ডার · ৳{due}"
    else:
        if not (data.message or "").strip():
            raise BusinessRuleError("Message required for custom notify")
        body = data.message.strip()
        subject = data.subject or "Dokan message"

    bits: list[str] = []
    sms_sent = False
    email_sent = False
    wa_url: str | None = None

    if "sms" in channels:
        if not customer.phone:
            raise BusinessRuleError("Customer has no phone for SMS")
        log = await send_sms(
            session,
            shop_id,
            purpose=SmsPurpose.due_reminder if data.kind == "due" else SmsPurpose.other,
            to_phone=customer.phone,
            body=body,
            customer_id=customer.id,
            meta={"kind": data.kind, "channel": "sms"},
        )
        sms_sent = log.provider_status in ("sent", "mock_sent")
        bits.append(f"SMS → {customer.phone}")

    if "email" in channels:
        if not customer.email:
            raise BusinessRuleError("Customer has no email")
        await send_email(
            session,
            shop_id,
            to_email=customer.email,
            subject=subject,
            body=body,
            customer_id=customer.id,
            meta={"kind": data.kind, "channel": "email"},
        )
        email_sent = True
        bits.append(f"Email → {customer.email}")

    if "whatsapp" in channels:
        if not customer.phone:
            raise BusinessRuleError("Customer has no phone for WhatsApp")
        wa_url = _wa_url(customer.phone, body)
        bits.append("WhatsApp link ready")

    if not bits:
        raise BusinessRuleError("Pick at least one channel: sms, email, whatsapp")

    await session.commit()
    return CustomerNotifyResponse(
        sms_sent=sms_sent,
        email_sent=email_sent,
        wa_url=wa_url,
        detail=" · ".join(bits),
    )