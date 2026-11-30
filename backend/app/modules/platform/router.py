from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.user import User
from app.modules.billing.schemas import InvoiceResponse
from app.modules.platform.deps import require_platform_admin
from app.modules.platform import service
from app.modules.platform.schemas import (
    GrantFreeRequest,
    PlatformShopRow,
    PlatformStats,
    SetPlanRequest,
    SetStatusRequest,
)

router = APIRouter(prefix="/api/v1/platform", tags=["platform"])


@router.get("/stats", response_model=PlatformStats)
async def platform_stats(
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> PlatformStats:
    return await service.stats(session)


@router.get("/shops", response_model=list[PlatformShopRow])
async def platform_shops(
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
    q: str | None = Query(None),
) -> list[PlatformShopRow]:
    return await service.list_shops(session, q)


@router.get("/shops/{shop_id}", response_model=PlatformShopRow)
async def platform_shop(
    shop_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> PlatformShopRow:
    return await service.get_shop(session, shop_id)


@router.post("/shops/{shop_id}/grant-free", response_model=PlatformShopRow)
async def grant_free(
    shop_id: UUID,
    body: GrantFreeRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> PlatformShopRow:
    return await service.grant_free(session, shop_id, body)


@router.post("/shops/{shop_id}/plan", response_model=PlatformShopRow)
async def set_plan(
    shop_id: UUID,
    body: SetPlanRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> PlatformShopRow:
    return await service.set_plan(session, shop_id, body)


@router.post("/shops/{shop_id}/status", response_model=PlatformShopRow)
async def set_status(
    shop_id: UUID,
    body: SetStatusRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> PlatformShopRow:
    return await service.set_status(session, shop_id, body)


@router.get("/shops/{shop_id}/invoices", response_model=list[InvoiceResponse])
async def shop_invoices(
    shop_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> list[InvoiceResponse]:
    return await service.shop_invoices(session, shop_id)


@router.post("/shops/{shop_id}/invoices/generate", response_model=InvoiceResponse)
async def generate_invoice(
    shop_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
    month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
) -> InvoiceResponse:
    return await service.generate_invoice_for_shop(session, shop_id, month)


@router.post("/shops/{shop_id}/invoices/{invoice_id}/mark-paid", response_model=InvoiceResponse)
async def mark_paid(
    shop_id: UUID,
    invoice_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_platform_admin)],
) -> InvoiceResponse:
    return await service.mark_invoice_paid(session, shop_id, invoice_id)
