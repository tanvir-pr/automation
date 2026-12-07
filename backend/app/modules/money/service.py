"""Wallet balances: cash / bKash / Nagad / bank — competitor day-book parity."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRuleError, NotFoundError
from app.models.enums import MoneyAccountKind, PaymentMethod
from app.models.money import MoneyAccount, MoneyLedgerEntry
from app.models.user import User
from app.modules.money.schemas import (
    MoneyAccountResponse,
    MoneyAdjustRequest,
    MoneyLedgerEntryResponse,
    MoneySnapshot,
    MoneyTransferRequest,
)

SYSTEM_NAMES: dict[MoneyAccountKind, tuple[str, str]] = {
    MoneyAccountKind.cash: ("Cash drawer", "ক্যাশ ড্রয়ার"),
    MoneyAccountKind.bkash: ("bKash", "বিকাশ"),
    MoneyAccountKind.nagad: ("Nagad", "নগদ"),
    MoneyAccountKind.bank: ("Bank", "ব্যাংক"),
}


def _kind(value: str | MoneyAccountKind | PaymentMethod) -> MoneyAccountKind:
    raw = value.value if hasattr(value, "value") else str(value)
    raw = raw.strip().lower()
    if raw == "credit":
        raise BusinessRuleError("Credit is not a money account")
    try:
        return MoneyAccountKind(raw)
    except ValueError as exc:
        raise BusinessRuleError(f"Unknown money account: {raw}") from exc


def method_to_kind(method: PaymentMethod | str) -> MoneyAccountKind | None:
    raw = method.value if isinstance(method, PaymentMethod) else str(method)
    raw = raw.strip().lower()
    if raw == PaymentMethod.credit.value:
        return None
    try:
        return MoneyAccountKind(raw)
    except ValueError:
        return None


async def ensure_accounts(session: AsyncSession, shop_id: UUID) -> list[MoneyAccount]:
    existing = {
        a.kind: a
        for a in (
            await session.scalars(select(MoneyAccount).where(MoneyAccount.shop_id == shop_id))
        ).all()
    }
    created = False
    for kind, (en, _bn) in SYSTEM_NAMES.items():
        if kind not in existing:
            row = MoneyAccount(
                shop_id=shop_id,
                kind=kind,
                name=en,
                balance=Decimal("0"),
                is_system=True,
            )
            session.add(row)
            existing[kind] = row
            created = True
    if created:
        await session.flush()
    return [existing[k] for k in MoneyAccountKind]


async def get_account(
    session: AsyncSession, shop_id: UUID, kind: MoneyAccountKind
) -> MoneyAccount:
    await ensure_accounts(session, shop_id)
    account = await session.scalar(
        select(MoneyAccount).where(MoneyAccount.shop_id == shop_id, MoneyAccount.kind == kind)
    )
    if account is None:
        raise NotFoundError("Money account not found")
    return account


async def apply_delta(
    session: AsyncSession,
    shop_id: UUID,
    *,
    method: PaymentMethod | str | MoneyAccountKind,
    delta: Decimal,
    ref_type: str,
    ref_id: UUID | None = None,
    note: str | None = None,
    user_id: UUID | None = None,
) -> MoneyAccount | None:
    """Post inflow (+) or outflow (−) to the wallet for a payment method. Skips credit."""
    if delta == 0:
        return None
    if isinstance(method, MoneyAccountKind):
        kind = method
    else:
        kind = method_to_kind(method)  # type: ignore[arg-type]
        if kind is None:
            return None
    account = await get_account(session, shop_id, kind)
    account.balance = Decimal(account.balance) + Decimal(delta)
    session.add(
        MoneyLedgerEntry(
            shop_id=shop_id,
            account_id=account.id,
            delta=Decimal(delta),
            balance_after=account.balance,
            ref_type=ref_type,
            ref_id=ref_id,
            note=note,
            user_id=user_id,
        )
    )
    await session.flush()
    return account


async def list_accounts(session: AsyncSession, shop_id: UUID) -> MoneySnapshot:
    rows = await ensure_accounts(session, shop_id)
    accounts = [
        MoneyAccountResponse(
            id=a.id,
            kind=a.kind.value,
            name=a.name,
            balance=a.balance,
            is_system=a.is_system,
        )
        for a in rows
    ]
    total = sum((a.balance for a in accounts), Decimal("0"))
    return MoneySnapshot(accounts=accounts, total=total)


async def list_ledger(
    session: AsyncSession, shop_id: UUID, *, kind: str | None = None, limit: int = 50
) -> list[MoneyLedgerEntryResponse]:
    await ensure_accounts(session, shop_id)
    stmt = (
        select(MoneyLedgerEntry, MoneyAccount)
        .join(MoneyAccount, MoneyAccount.id == MoneyLedgerEntry.account_id)
        .where(MoneyLedgerEntry.shop_id == shop_id)
        .order_by(MoneyLedgerEntry.created_at.desc())
        .limit(limit)
    )
    if kind:
        stmt = stmt.where(MoneyAccount.kind == _kind(kind))
    rows = (await session.execute(stmt)).all()
    return [
        MoneyLedgerEntryResponse(
            id=e.id,
            account_id=e.account_id,
            account_kind=a.kind.value,
            account_name=a.name,
            delta=e.delta,
            balance_after=e.balance_after,
            ref_type=e.ref_type,
            ref_id=e.ref_id,
            note=e.note,
            created_at=e.created_at,
        )
        for e, a in rows
    ]


async def transfer(
    session: AsyncSession, shop_id: UUID, data: MoneyTransferRequest, user: User
) -> MoneySnapshot:
    src = _kind(data.from_kind)
    dst = _kind(data.to_kind)
    if src == dst:
        raise BusinessRuleError("Pick two different accounts")
    from_acc = await get_account(session, shop_id, src)
    if Decimal(from_acc.balance) < data.amount:
        raise BusinessRuleError(f"Insufficient {src.value} balance ({from_acc.balance})")
    await apply_delta(
        session,
        shop_id,
        method=src,
        delta=-data.amount,
        ref_type="transfer_out",
        note=data.note or f"Transfer to {dst.value}",
        user_id=user.id,
    )
    await apply_delta(
        session,
        shop_id,
        method=dst,
        delta=data.amount,
        ref_type="transfer_in",
        note=data.note or f"Transfer from {src.value}",
        user_id=user.id,
    )
    await session.commit()
    return await list_accounts(session, shop_id)


async def set_opening_balance(
    session: AsyncSession, shop_id: UUID, data: MoneyAdjustRequest, user: User
) -> MoneySnapshot:
    """Set absolute balance (import paper day-book opening)."""
    kind = _kind(data.kind)
    account = await get_account(session, shop_id, kind)
    current = Decimal(account.balance)
    target = Decimal(data.balance)
    delta = target - current
    if delta != 0:
        await apply_delta(
            session,
            shop_id,
            method=kind,
            delta=delta,
            ref_type="opening_adjust",
            note=data.note or "Opening / adjust balance",
            user_id=user.id,
        )
    await session.commit()
    return await list_accounts(session, shop_id)
