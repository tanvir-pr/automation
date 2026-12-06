from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import get_current_user, require_roles
from app.modules.commerce import service
from app.modules.commerce.schemas import (
    ConvertQuoteRequest,
    CouponCreate,
    CouponPreview,
    CouponResponse,
    CouponUpdate,
    QuotationCreate,
    QuotationResponse,
)
from app.modules.sales.schemas import PaymentCreate, SaleResponse

router = APIRouter(prefix="/api/v1", tags=["commerce"])


@router.get("/coupons", response_model=list[CouponResponse])
async def list_coupons(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
) -> list[CouponResponse]:
    return await service.list_coupons(session, user.shop_id)


@router.post("/coupons", response_model=CouponResponse, status_code=status.HTTP_201_CREATED)
async def create_coupon(
    body: CouponCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> CouponResponse:
    return await service.create_coupon(session, user.shop_id, body)


@router.patch("/coupons/{coupon_id}", response_model=CouponResponse)
async def update_coupon(
    coupon_id: UUID,
    body: CouponUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> CouponResponse:
    return await service.update_coupon(session, user.shop_id, coupon_id, body)


@router.get("/coupons/preview", response_model=CouponPreview)
async def preview_coupon(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    code: str = Query(...),
    bill: Decimal = Query(..., ge=0),
) -> CouponPreview:
    return await service.preview_coupon(session, user.shop_id, code, bill)


@router.get("/quotations", response_model=list[QuotationResponse])
async def list_quotations(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
) -> list[QuotationResponse]:
    return await service.list_quotations(session, user.shop_id)


@router.post("/quotations", response_model=QuotationResponse, status_code=status.HTTP_201_CREATED)
async def create_quotation(
    body: QuotationCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager, UserRole.staff))],
) -> QuotationResponse:
    return await service.create_quotation(session, user.shop_id, user, body)


@router.post("/quotations/{quotation_id}/convert", response_model=SaleResponse)
async def convert_quotation(
    quotation_id: UUID,
    body: ConvertQuoteRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager, UserRole.staff))],
) -> SaleResponse:
    payments = [PaymentCreate.model_validate(p) for p in body.payments]
    return await service.convert_quotation(
        session,
        user.shop_id,
        user,
        quotation_id,
        payments=payments,
        shift_id=body.shift_id,
        device_id=body.device_id,
        coupon_code=body.coupon_code,
    )
