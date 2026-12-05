from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class SalesSummaryResponse(BaseModel):
    from_date: date
    to_date: date
    total_sales: Decimal
    total_discount: Decimal
    total_points_discount: Decimal = Decimal("0")
    bill_count: int
    cash: Decimal
    bkash: Decimal
    nagad: Decimal
    bank: Decimal = Decimal("0")
    credit: Decimal
    estimated_profit: Decimal
    by_staff: list[dict]


class LowStockItem(BaseModel):
    variant_id: UUID
    product_name: str
    variant_name: str
    barcode: str | None
    current_stock: Decimal
    low_stock_threshold: Decimal


class ExpiringItem(BaseModel):
    batch_id: UUID
    variant_id: UUID
    product_name: str
    variant_name: str
    expiry_date: date | None
    remaining_qty: Decimal


class BestsellerItem(BaseModel):
    variant_id: UUID
    product_name: str
    variant_name: str
    category: str
    qty_sold: Decimal
    revenue: Decimal
    est_profit: Decimal


class CategorySalesItem(BaseModel):
    category: str
    qty_sold: Decimal
    revenue: Decimal
    est_profit: Decimal
    share_pct: Decimal


class TrendPoint(BaseModel):
    period: str  # YYYY-MM or YYYY-MM-DD
    sales: Decimal
    profit: Decimal
    bill_count: int
    purchases: Decimal = Decimal("0")
    costs: Decimal = Decimal("0")


class WeekdayPoint(BaseModel):
    weekday: int  # 0=Mon … 6=Sun (ISO)
    label: str
    sales: Decimal
    bill_count: int


class NamedAmount(BaseModel):
    name: str
    amount: Decimal


class ReturnsSummary(BaseModel):
    return_count: int
    qty_returned: Decimal
    refund_amount: Decimal
    damaged_count: int
    damaged_refund: Decimal


class InvestVsProfit(BaseModel):
    stock_at_cost: Decimal
    stock_at_sell: Decimal
    purchases_in_period: Decimal
    sales: Decimal
    gross_profit: Decimal
    operating_costs: Decimal
    inventory_loss: Decimal
    returns_refund: Decimal
    net_profit: Decimal
    gross_margin_pct: Decimal
    roi_on_stock_pct: Decimal
    roi_on_purchases_pct: Decimal


class InsightsAnalyticsResponse(BaseModel):
    from_date: date
    to_date: date
    grain: str
    bestsellers: list[BestsellerItem] = Field(default_factory=list)
    by_category: list[CategorySalesItem] = Field(default_factory=list)
    trend: list[TrendPoint] = Field(default_factory=list)
    by_weekday: list[WeekdayPoint] = Field(default_factory=list)
    payment_mix: list[NamedAmount] = Field(default_factory=list)
    invest_vs_profit: InvestVsProfit
    returns: ReturnsSummary
