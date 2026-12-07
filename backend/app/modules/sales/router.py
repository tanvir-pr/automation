from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import get_current_user, require_roles
from app.modules.sales import service
from app.modules.sales.schemas import (
    ReceiptResponse,
    ReturnCreate,
    ReturnResponse,
    SaleCreate,
    SaleNotifyRequest,
    SaleNotifyResponse,
    SaleResponse,
)

router = APIRouter(prefix="/api/v1/sales", tags=["sales"])
returns_router = APIRouter(prefix="/api/v1/returns", tags=["returns"])


@router.post("", response_model=SaleResponse, status_code=status.HTTP_201_CREATED)
async def create_sale(
    body: SaleCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[
        User, Depends(require_roles(UserRole.admin, UserRole.manager, UserRole.staff))
    ],
) -> SaleResponse:
    return await service.create_sale(session, body, user)


@router.get("", response_model=list[SaleResponse])
async def list_sales(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    from_date: str | None = Query(None),
    to_date: str | None = Query(None),
    method: str | None = Query(None),
    q: str | None = Query(None),
) -> list[SaleResponse]:
    from datetime import date

    fd = date.fromisoformat(from_date) if from_date else None
    td = date.fromisoformat(to_date) if to_date else None
    return await service.list_sales(
        session,
        user.shop_id,
        limit=limit,
        offset=offset,
        from_date=fd,
        to_date=td,
        method=method,
        q=q,
    )


@router.get("/by-bill/{bill_no}", response_model=SaleResponse)
async def get_sale_by_bill(
    bill_no: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
) -> SaleResponse:
    return await service.get_sale_by_bill(session, user.shop_id, bill_no)


@router.post("/by-bill/{bill_no}/receipt", response_model=ReceiptResponse)
async def reprint_receipt(
    bill_no: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
) -> ReceiptResponse:
    return await service.reprint_receipt(session, user.shop_id, bill_no, user)


@router.post("/by-bill/{bill_no}/notify", response_model=SaleNotifyResponse)
async def notify_sale(
    bill_no: str,
    body: SaleNotifyRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[
        User, Depends(require_roles(UserRole.admin, UserRole.manager, UserRole.staff))
    ],
) -> SaleNotifyResponse:
    return await service.notify_sale(session, user.shop_id, bill_no, body)


@returns_router.get("", response_model=list[ReturnResponse])
async def list_returns(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(50, ge=1, le=200),
) -> list[ReturnResponse]:
    return await service.list_returns(session, user.shop_id, limit=limit)


@returns_router.post("", response_model=ReturnResponse, status_code=status.HTTP_201_CREATED)
async def create_return(
    body: ReturnCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[
        User, Depends(require_roles(UserRole.admin, UserRole.manager, UserRole.staff))
    ],
) -> ReturnResponse:
    return await service.create_return(session, user.shop_id, body, user)