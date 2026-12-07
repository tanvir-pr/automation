from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import NotFoundError
from app.db.session import get_db
from app.models.customer import Customer
from app.models.sales import Sale
from app.models.shop import Shop
from app.modules.customers.service import customer_ledger, get_customer_due

router = APIRouter(prefix="/api/v1/public", tags=["public"])


class PublicBillItem(BaseModel):
    qty: Decimal
    unit_price: Decimal
    discount: Decimal


class PublicBillResponse(BaseModel):
    shop_name: str
    shop_phone: str | None = None
    shop_address: str | None = None
    shop_logo_url: str | None = None
    bill_no: str
    subtotal: Decimal
    discount: Decimal
    points_discount: Decimal
    total: Decimal
    created_at: str
    items: list[PublicBillItem]
    payments: list[dict]


class PublicDueLedgerLine(BaseModel):
    kind: str
    label: str
    bill_no: str | None = None
    method: str | None = None
    amount: Decimal
    balance_after: Decimal
    created_at: str
    note: str | None = None


class PublicDueResponse(BaseModel):
    shop_name: str
    shop_logo_url: str | None = None
    customer_name: str
    phone: str
    due: Decimal
    ledger: list[PublicDueLedgerLine] = []


@router.get("/bill/{token}", response_model=PublicBillResponse)
async def public_bill(
    token: str,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> PublicBillResponse:
    sale = await session.scalar(
        select(Sale)
        .where(Sale.public_token == token)
        .options(selectinload(Sale.items), selectinload(Sale.payments))
    )
    if sale is None:
        raise NotFoundError("Bill not found")
    shop = await session.scalar(select(Shop).where(Shop.id == sale.shop_id))
    return PublicBillResponse(
        shop_name=shop.name if shop else "Shop",
        shop_phone=shop.phone if shop else None,
        shop_address=shop.address if shop else None,
        shop_logo_url=shop.logo_url if shop else None,
        bill_no=sale.bill_no,
        subtotal=sale.subtotal,
        discount=sale.discount,
        points_discount=sale.points_discount or Decimal("0"),
        total=sale.total,
        created_at=sale.created_at.isoformat(),
        items=[
            PublicBillItem(qty=i.qty, unit_price=i.unit_price, discount=i.discount)
            for i in sale.items
        ],
        payments=[
            {"method": p.method.value, "amount": str(p.amount)} for p in sale.payments
        ],
    )


@router.get("/due/{token}", response_model=PublicDueResponse)
async def public_due(
    token: str,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> PublicDueResponse:
    customer = await session.scalar(select(Customer).where(Customer.due_token == token))
    if customer is None:
        raise NotFoundError("Due link not found")
    shop = await session.scalar(select(Shop).where(Shop.id == customer.shop_id))
    due = await get_customer_due(session, customer.shop_id, customer.id)
    ledger_rows = await customer_ledger(session, customer.shop_id, customer.id)
    return PublicDueResponse(
        shop_name=shop.name if shop else "Shop",
        shop_logo_url=shop.logo_url if shop else None,
        customer_name=customer.name,
        phone=customer.phone,
        due=due,
        ledger=[
            PublicDueLedgerLine(
                kind=e.kind,
                label=e.label,
                bill_no=e.bill_no,
                method=e.method,
                amount=e.amount,
                balance_after=e.balance_after,
                created_at=e.created_at.isoformat(),
                note=e.note,
            )
            for e in ledger_rows[:40]
        ],
    )
