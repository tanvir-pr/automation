from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import ForbiddenError
from app.db.session import get_db
from app.integrations.payments.sslcommerz import validate_payment
from app.models.enums import UserRole
from app.models.shop import Shop
from app.models.user import User
from app.modules.auth.deps import require_roles
from app.modules.billing import service
from app.modules.billing.cron import run_billing_cycle
from app.modules.billing.schemas import (
    BillingOverview,
    CheckoutRequest,
    CheckoutResponse,
    InvoiceResponse,
    PlanResponse,
)

router = APIRouter(prefix="/api/v1/billing", tags=["billing"])


async def _shop(session: AsyncSession, user: User) -> Shop:
    shop = await session.get(Shop, user.shop_id)
    assert shop is not None
    return shop


@router.get("/plans", response_model=list[PlanResponse])
async def plans(session: Annotated[AsyncSession, Depends(get_db)]) -> list[PlanResponse]:
    return await service.list_plans(session)


@router.get("/overview", response_model=BillingOverview)
async def overview(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
) -> BillingOverview:
    shop = await _shop(session, user)
    return await service.get_overview(session, shop, month)


@router.get("/invoices", response_model=list[InvoiceResponse])
async def invoices(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> list[InvoiceResponse]:
    return await service.list_invoices(session, user.shop_id)


@router.get("/invoices/{invoice_id}", response_model=InvoiceResponse)
async def invoice_detail(
    invoice_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> InvoiceResponse:
    return await service.get_invoice(session, user.shop_id, invoice_id)


@router.post("/invoices/generate", response_model=InvoiceResponse)
async def generate_invoice(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
) -> InvoiceResponse:
    shop = await _shop(session, user)
    return await service.generate_month_invoice(session, shop, month)


@router.post("/checkout", response_model=CheckoutResponse)
async def checkout(
    body: CheckoutRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> CheckoutResponse:
    shop = await _shop(session, user)
    return await service.create_checkout(session, shop, body.invoice_id, body.gateway)


@router.post("/sandbox/confirm/{payment_order_id}", response_model=InvoiceResponse)
async def sandbox_confirm(
    payment_order_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> InvoiceResponse:
    shop = await _shop(session, user)
    return await service.confirm_sandbox_payment(session, shop, payment_order_id)


@router.post("/change-plan/{plan_code}", response_model=BillingOverview)
async def change_plan(
    plan_code: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin))],
) -> BillingOverview:
    shop = await _shop(session, user)
    return await service.change_plan(session, shop, plan_code)


@router.post("/sslcommerz/ipn")
async def sslcommerz_ipn(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, str]:
    form = await request.form()
    data: dict[str, Any] = {k: str(v) for k, v in form.items()}
    status = (data.get("status") or "").upper()
    tran_id = data.get("tran_id")
    val_id = data.get("val_id")
    if status not in {"VALID", "VALIDATED"} or not tran_id or not val_id:
        return {"status": "ignored"}
    checked = await validate_payment(val_id=val_id)
    checked_status = (checked.get("status") or "").upper()
    if checked_status not in {"VALID", "VALIDATED"}:
        return {"status": "invalid"}
    checked_tran = str(checked.get("tran_id") or "")
    if checked_tran and checked_tran != tran_id:
        return {"status": "mismatch"}
    await service.mark_order_paid(session, tran_id=tran_id, raw=data)
    return {"status": "ok"}


@router.api_route("/cron/run-cycle", methods=["GET", "POST"])
async def cron_run_cycle(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db)],
    x_cron_secret: Annotated[str | None, Header()] = None,
    month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
) -> dict:
    auth = request.headers.get("authorization") or ""
    bearer = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    secret = x_cron_secret or bearer
    if not secret or secret != settings.CRON_SECRET:
        raise ForbiddenError("Invalid cron secret")
    return await run_billing_cycle(session, month=month)
