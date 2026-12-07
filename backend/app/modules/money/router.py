from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import require_roles
from app.modules.money import service
from app.modules.money.schemas import (
    MoneyAdjustRequest,
    MoneyLedgerEntryResponse,
    MoneySnapshot,
    MoneyTransferRequest,
)

router = APIRouter(prefix="/api/v1/money", tags=["money"])


@router.get("", response_model=MoneySnapshot)
async def money_accounts(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> MoneySnapshot:
    return await service.list_accounts(session, user.shop_id)


@router.get("/ledger", response_model=list[MoneyLedgerEntryResponse])
async def money_ledger(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    kind: str | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
) -> list[MoneyLedgerEntryResponse]:
    return await service.list_ledger(session, user.shop_id, kind=kind, limit=limit)


@router.post("/transfer", response_model=MoneySnapshot)
async def money_transfer(
    body: MoneyTransferRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> MoneySnapshot:
    return await service.transfer(session, user.shop_id, body, user)


@router.post("/adjust", response_model=MoneySnapshot)
async def money_adjust(
    body: MoneyAdjustRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> MoneySnapshot:
    return await service.set_opening_balance(session, user.shop_id, body, user)
