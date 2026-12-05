import json
from datetime import date
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import get_current_user, require_roles
from app.modules.chat import tool_executors
from app.modules.reports import service
from app.modules.reports.schemas import (
    BestsellerItem,
    CategorySalesItem,
    ExpiringItem,
    InsightsAnalyticsResponse,
    InvestVsProfit,
    LowStockItem,
    ReturnsSummary,
    SalesSummaryResponse,
    TrendPoint,
    WeekdayPoint,
)

router = APIRouter(prefix="/api/v1/reports", tags=["reports"])


@router.get("/sales-summary", response_model=SalesSummaryResponse)
async def sales_summary(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
    staff_id: UUID | None = None,
) -> SalesSummaryResponse:
    return await service.sales_summary(
        session, user.shop_id, from_date, to_date, user_id=staff_id
    )


@router.get("/analytics", response_model=InsightsAnalyticsResponse)
async def insights_analytics(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
    grain: str = Query("auto", pattern="^(auto|day|month)$"),
    bestseller_limit: int = Query(10, ge=3, le=50),
) -> InsightsAnalyticsResponse:
    """Bestsellers, category mix, trends, weekday, payment, invest vs profit, returns."""
    return await service.insights_analytics(
        session,
        user.shop_id,
        from_date,
        to_date,
        grain=grain,
        bestseller_limit=bestseller_limit,
    )


@router.get("/bestsellers", response_model=list[BestsellerItem])
async def bestsellers(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
    limit: int = Query(10, ge=1, le=50),
    metric: str = Query("revenue", pattern="^(revenue|qty)$"),
) -> list[BestsellerItem]:
    return await service.bestsellers(
        session, user.shop_id, from_date, to_date, limit=limit, metric=metric
    )


@router.get("/sales-by-category", response_model=list[CategorySalesItem])
async def sales_by_category(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
) -> list[CategorySalesItem]:
    return await service.sales_by_category(session, user.shop_id, from_date, to_date)


@router.get("/sales-trend", response_model=list[TrendPoint])
async def sales_trend(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
    grain: str = Query("month", pattern="^(day|month)$"),
) -> list[TrendPoint]:
    return await service.sales_trend(
        session, user.shop_id, from_date, to_date, grain=grain
    )


@router.get("/sales-by-weekday", response_model=list[WeekdayPoint])
async def sales_by_weekday(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
) -> list[WeekdayPoint]:
    return await service.sales_by_weekday(session, user.shop_id, from_date, to_date)


@router.get("/invest-vs-profit", response_model=InvestVsProfit)
async def invest_vs_profit(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
) -> InvestVsProfit:
    return await service.invest_vs_profit(session, user.shop_id, from_date, to_date)


@router.get("/returns-summary", response_model=ReturnsSummary)
async def returns_summary(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    from_date: date = Query(...),
    to_date: date = Query(...),
) -> ReturnsSummary:
    return await service.returns_summary(session, user.shop_id, from_date, to_date)



@router.get("/low-stock", response_model=list[LowStockItem])
async def low_stock(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
) -> list[LowStockItem]:
    return await service.low_stock_report(session, user.shop_id)


@router.get("/expiring", response_model=list[ExpiringItem])
async def expiring(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    within_days: int = Query(30, ge=1, le=365),
) -> list[ExpiringItem]:
    return await service.expiring_report(session, user.shop_id, within_days=within_days)


@router.get("/reorder")
async def reorder(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    cover_days: int = Query(14, ge=1, le=90),
) -> dict[str, Any]:
    raw = await tool_executors.reorder_suggestion(
        session, user, {"cover_days": cover_days}
    )
    return json.loads(raw)


@router.get("/seasonal")
async def seasonal(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
    season: str = Query("winter_start"),
) -> dict[str, Any]:
    raw = await tool_executors.seasonal_top_products(session, user, {"season": season})
    return json.loads(raw)
