from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import require_roles
from app.modules.expenses import service
from app.modules.expenses.schemas import (
    ExpenseCategoryCreate,
    ExpenseCategoryItem,
    ExpenseCategoryList,
    ExpenseCreate,
    ExpenseResponse,
    ExpenseSummary,
    ExpenseUpdate,
    InventoryLossCreate,
    InventoryValuation,
    ShopFinanceSnapshot,
)

router = APIRouter(prefix="/api/v1/expenses", tags=["expenses"])


@router.get("/categories", response_model=ExpenseCategoryList)
async def categories(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ExpenseCategoryList:
    return await service.list_category_items(session, user.shop_id)


@router.post(
    "/categories",
    response_model=ExpenseCategoryItem,
    status_code=status.HTTP_201_CREATED,
)
async def create_category(
    body: ExpenseCategoryCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ExpenseCategoryItem:
    return await service.create_category(session, user.shop_id, body)


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def deactivate_category(
    category_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> None:
    await service.deactivate_category(session, user.shop_id, category_id)


@router.get("/summary", response_model=ExpenseSummary)
async def summary(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
) -> ExpenseSummary:
    return await service.expense_summary(session, user.shop_id, from_date, to_date)


@router.get("/inventory-value", response_model=InventoryValuation)
async def inventory_value(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> InventoryValuation:
    return await service.inventory_valuation(session, user.shop_id)


@router.get("/finance-snapshot", response_model=ShopFinanceSnapshot)
async def finance_snapshot(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ShopFinanceSnapshot:
    return await service.finance_snapshot(session, user.shop_id)


@router.get("", response_model=list[ExpenseResponse])
async def list_expenses(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date | None = None,
    to_date: date | None = None,
    category: str | None = None,
) -> list[ExpenseResponse]:
    return await service.list_expenses(
        session,
        user.shop_id,
        from_date=from_date,
        to_date=to_date,
        category=category,
    )


@router.post("", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_expense(
    body: ExpenseCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ExpenseResponse:
    return await service.create_expense(session, user.shop_id, body, user)


@router.post("/inventory-loss", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_inventory_loss(
    body: InventoryLossCreate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ExpenseResponse:
    return await service.create_inventory_loss(session, user.shop_id, body, user)


@router.patch("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    expense_id: UUID,
    body: ExpenseUpdate,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> ExpenseResponse:
    return await service.update_expense(session, user.shop_id, expense_id, body)


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(
    expense_id: UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> None:
    await service.delete_expense(session, user.shop_id, expense_id)
