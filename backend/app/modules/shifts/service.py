from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import BusinessRuleError, NotFoundError
from app.models.enums import PaymentMethod, PaymentType
from app.models.sales import Payment, Sale
from app.models.shift import CashClosing, Shift
from app.models.user import User
from app.modules.shifts.schemas import (
    CashCloseRequest,
    ShiftOpenRequest,
    ShiftResponse,
    ShiftSummaryResponse,
    ShiftTodayItem,
    ShiftsTodayResponse,
)


def _shop_day_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, time.min, tzinfo=UTC)
    end = start + timedelta(days=1)
    return start, end


def _shift_response(shift: Shift) -> ShiftResponse:
    user_name = shift.user.name if getattr(shift, "user", None) is not None else None
    return ShiftResponse(
        id=shift.id,
        user_id=shift.user_id,
        user_name=user_name,
        branch_id=shift.branch_id,
        opened_at=shift.opened_at,
        closed_at=shift.closed_at,
        opening_cash=shift.opening_cash,
        is_open=shift.closed_at is None,
        cash_closing=shift.cash_closing,
    )


async def open_shift(session: AsyncSession, data: ShiftOpenRequest, user: User) -> ShiftResponse:
    shop_id = user.shop_id
    open_existing = await session.scalar(
        select(Shift).where(
            Shift.shop_id == shop_id,
            Shift.user_id == user.id,
            Shift.closed_at.is_(None),
        )
    )
    if open_existing:
        raise BusinessRuleError("You already have an open shift — close it first")

    shift = Shift(
        shop_id=shop_id,
        user_id=user.id,
        branch_id=data.branch_id or user.branch_id,
        opened_at=datetime.now(UTC),
        opening_cash=data.opening_cash,
    )
    session.add(shift)
    await session.commit()
    loaded = await session.scalar(
        select(Shift)
        .where(Shift.id == shift.id, Shift.shop_id == shop_id)
        .options(selectinload(Shift.cash_closing), selectinload(Shift.user))
    )
    assert loaded is not None
    return _shift_response(loaded)


async def _payment_sum(
    session: AsyncSession, shop_id: UUID, shift_id: UUID, method: PaymentMethod
) -> Decimal:
    total = await session.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .join(Sale, Payment.sale_id == Sale.id)
        .where(
            Sale.shop_id == shop_id,
            Sale.shift_id == shift_id,
            Payment.shop_id == shop_id,
            Payment.payment_type == PaymentType.sale,
            Payment.method == method,
        )
    )
    return Decimal(total or 0)


async def shift_summary(
    session: AsyncSession, shop_id: UUID, shift_id: UUID
) -> ShiftSummaryResponse:
    shift = await session.scalar(
        select(Shift)
        .where(Shift.id == shift_id, Shift.shop_id == shop_id)
        .options(selectinload(Shift.user))
    )
    if shift is None:
        raise NotFoundError("Shift not found")

    cash = await _payment_sum(session, shop_id, shift_id, PaymentMethod.cash)
    bkash = await _payment_sum(session, shop_id, shift_id, PaymentMethod.bkash)
    nagad = await _payment_sum(session, shop_id, shift_id, PaymentMethod.nagad)
    bank = await _payment_sum(session, shop_id, shift_id, PaymentMethod.bank)
    credit = await _payment_sum(session, shop_id, shift_id, PaymentMethod.credit)
    bill_count = int(
        await session.scalar(
            select(func.count())
            .select_from(Sale)
            .where(Sale.shop_id == shop_id, Sale.shift_id == shift_id)
        )
        or 0
    )
    points_discount = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Sale.points_discount), 0)).where(
                Sale.shop_id == shop_id,
                Sale.shift_id == shift_id,
            )
        )
        or 0
    )
    bill_discount = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Sale.discount), 0)).where(
                Sale.shop_id == shop_id,
                Sale.shift_id == shift_id,
            )
        )
        or 0
    )
    expected = shift.opening_cash + cash
    user_name = shift.user.name if shift.user is not None else None
    return ShiftSummaryResponse(
        shift_id=shift.id,
        user_id=shift.user_id,
        user_name=user_name,
        opening_cash=shift.opening_cash,
        cash_sales=cash,
        bkash_sales=bkash,
        nagad_sales=nagad,
        bank_sales=bank,
        credit_sales=credit,
        points_discount=points_discount,
        bill_discount=bill_discount,
        expected_cash=expected,
        current_cash=expected,
        bill_count=bill_count,
        is_open=shift.closed_at is None,
    )


async def close_shift(
    session: AsyncSession, shop_id: UUID, shift_id: UUID, data: CashCloseRequest, user: User
) -> ShiftResponse:
    shift = await session.scalar(
        select(Shift)
        .where(Shift.id == shift_id, Shift.shop_id == shop_id)
        .options(selectinload(Shift.cash_closing), selectinload(Shift.user))
    )
    if shift is None:
        raise NotFoundError("Shift not found")
    if shift.user_id != user.id and user.role.value == "staff":
        raise BusinessRuleError("Cannot close another user's shift")
    if shift.closed_at is not None:
        raise BusinessRuleError("Shift already closed")

    summary = await shift_summary(session, shop_id, shift_id)
    closing = CashClosing(
        shop_id=shop_id,
        shift_id=shift.id,
        expected_cash=summary.expected_cash,
        counted_cash=data.counted_cash,
        difference=data.counted_cash - summary.expected_cash,
        note=data.note,
    )
    shift.closed_at = datetime.now(UTC)
    shift.cash_closing = closing
    session.add(closing)
    await session.commit()
    loaded = await session.scalar(
        select(Shift)
        .where(Shift.id == shift.id, Shift.shop_id == shop_id)
        .options(selectinload(Shift.cash_closing), selectinload(Shift.user))
    )
    assert loaded is not None
    return _shift_response(loaded)


async def get_shift(session: AsyncSession, shop_id: UUID, shift_id: UUID) -> ShiftResponse:
    shift = await session.scalar(
        select(Shift)
        .where(Shift.id == shift_id, Shift.shop_id == shop_id)
        .options(selectinload(Shift.cash_closing), selectinload(Shift.user))
    )
    if shift is None:
        raise NotFoundError("Shift not found")
    return _shift_response(shift)


async def my_open_shift(session: AsyncSession, user: User) -> ShiftResponse | None:
    shift = await session.scalar(
        select(Shift)
        .where(
            Shift.shop_id == user.shop_id,
            Shift.user_id == user.id,
            Shift.closed_at.is_(None),
        )
        .options(selectinload(Shift.cash_closing), selectinload(Shift.user))
    )
    return _shift_response(shift) if shift else None


async def shifts_today(
    session: AsyncSession, shop_id: UUID, day: date | None = None
) -> ShiftsTodayResponse:
    day = day or datetime.now(UTC).date()
    start, end = _shop_day_bounds(day)

    rows = (
        await session.scalars(
            select(Shift)
            .where(
                Shift.shop_id == shop_id,
                Shift.opened_at >= start,
                Shift.opened_at < end,
            )
            .options(selectinload(Shift.user), selectinload(Shift.cash_closing))
            .order_by(Shift.opened_at.desc())
        )
    ).all()

    items: list[ShiftTodayItem] = []
    open_count = 0
    closed_count = 0
    for shift in rows:
        summary = await shift_summary(session, shop_id, shift.id)
        is_open = shift.closed_at is None
        if is_open:
            open_count += 1
        else:
            closed_count += 1
        closing = shift.cash_closing
        items.append(
            ShiftTodayItem(
                id=shift.id,
                user_id=shift.user_id,
                user_name=shift.user.name if shift.user else "Staff",
                opened_at=shift.opened_at,
                closed_at=shift.closed_at,
                is_open=is_open,
                opening_cash=shift.opening_cash,
                current_cash=summary.current_cash,
                counted_cash=closing.counted_cash if closing else None,
                difference=closing.difference if closing else None,
                cash_sales=summary.cash_sales,
                bill_count=summary.bill_count,
            )
        )

    return ShiftsTodayResponse(
        date=day.isoformat(),
        open_count=open_count,
        closed_count=closed_count,
        shifts=items,
    )
