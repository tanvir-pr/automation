from datetime import date, datetime, time, timedelta
from decimal import Decimal
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlalchemy.types import Date as SADate

from app.models.enums import PaymentMethod, PaymentType
from app.models.expense import ShopExpense
from app.models.product import Batch, Product, ProductVariant
from app.models.sales import Payment, Return, Sale, SaleItem
from app.models.supplier import PurchaseInvoice
from app.models.user import User
from app.modules.reports.schemas import (
    BestsellerItem,
    CategorySalesItem,
    ExpiringItem,
    InsightsAnalyticsResponse,
    InvestVsProfit,
    LowStockItem,
    NamedAmount,
    ReturnsSummary,
    SalesSummaryResponse,
    TrendPoint,
    WeekdayPoint,
)
from app.modules.stock.helpers import get_batch_stock, get_variant_stock

UTC = ZoneInfo("UTC")

_WEEKDAY_EN = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
_UNCATEGORIZED = "Uncategorized"


def _day_bounds(from_date: date, to_date: date) -> tuple[datetime, datetime]:
    start = datetime.combine(from_date, time.min, tzinfo=UTC)
    end = datetime.combine(to_date + timedelta(days=1), time.min, tzinfo=UTC)
    return start, end


async def sales_summary(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
    user_id: UUID | None = None,
) -> SalesSummaryResponse:
    start, end = _day_bounds(from_date, to_date)
    sale_filter = [
        Sale.shop_id == shop_id,
        Sale.created_at >= start,
        Sale.created_at < end,
    ]
    if user_id:
        sale_filter.append(Sale.user_id == user_id)

    total_sales = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Sale.total), 0)).where(*sale_filter)
        )
        or 0
    )
    total_discount = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Sale.discount), 0)).where(*sale_filter)
        )
        or 0
    )
    total_points_discount = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Sale.points_discount), 0)).where(*sale_filter)
        )
        or 0
    )
    bill_count = int(
        await session.scalar(select(func.count()).select_from(Sale).where(*sale_filter)) or 0
    )

    async def pay_sum(method: PaymentMethod) -> Decimal:
        q = (
            select(func.coalesce(func.sum(Payment.amount), 0))
            .join(Sale, Payment.sale_id == Sale.id)
            .where(
                *sale_filter,
                Payment.shop_id == shop_id,
                Payment.payment_type == PaymentType.sale,
                Payment.method == method,
            )
        )
        return Decimal(await session.scalar(q) or 0)

    # Estimated profit: sale line net - cost from batch
    profit = Decimal("0")
    sales = (
        await session.scalars(
            select(Sale)
            .where(*sale_filter)
            .options(selectinload(Sale.items))
        )
    ).all()
    for sale in sales:
        for item in sale.items:
            cost = Decimal("0")
            if item.batch_id:
                batch = await session.scalar(
                    select(Batch).where(
                        Batch.id == item.batch_id,
                        Batch.shop_id == shop_id,
                    )
                )
                if batch:
                    cost = batch.cost_price * item.qty
            revenue = item.unit_price * item.qty - item.discount
            profit += revenue - cost

    staff_rows = (
        await session.execute(
            select(
                Sale.user_id,
                User.name,
                func.count(Sale.id),
                func.coalesce(func.sum(Sale.total), 0),
                func.coalesce(func.sum(Sale.points_discount), 0),
                func.coalesce(func.sum(Sale.points_redeemed), 0),
                func.coalesce(func.sum(Sale.discount), 0),
            )
            .join(User, User.id == Sale.user_id)
            .where(*sale_filter, User.shop_id == shop_id)
            .group_by(Sale.user_id, User.name)
        )
    ).all()
    by_staff = [
        {
            "user_id": str(row[0]),
            "name": row[1],
            "bill_count": int(row[2]),
            "total": str(row[3]),
            "points_discount": str(row[4]),
            "points_redeemed": int(row[5] or 0),
            "bill_discount": str(row[6]),
        }
        for row in staff_rows
    ]

    return SalesSummaryResponse(
        from_date=from_date,
        to_date=to_date,
        total_sales=total_sales,
        total_discount=total_discount,
        total_points_discount=total_points_discount,
        bill_count=bill_count,
        cash=await pay_sum(PaymentMethod.cash),
        bkash=await pay_sum(PaymentMethod.bkash),
        nagad=await pay_sum(PaymentMethod.nagad),
        bank=await pay_sum(PaymentMethod.bank),
        credit=await pay_sum(PaymentMethod.credit),
        estimated_profit=profit,
        by_staff=by_staff,
    )


async def low_stock_report(session: AsyncSession, shop_id: UUID) -> list[LowStockItem]:
    variants = (
        await session.scalars(
            select(ProductVariant)
            .where(ProductVariant.shop_id == shop_id, ProductVariant.is_active.is_(True))
            .options(selectinload(ProductVariant.product))
        )
    ).all()
    items: list[LowStockItem] = []
    for v in variants:
        stock = await get_variant_stock(session, v.id)
        if stock <= v.low_stock_threshold:
            items.append(
                LowStockItem(
                    variant_id=v.id,
                    product_name=v.product.name if v.product else "",
                    variant_name=v.name,
                    barcode=v.barcode,
                    current_stock=stock,
                    low_stock_threshold=v.low_stock_threshold,
                )
            )
    return items


async def expiring_report(
    session: AsyncSession, shop_id: UUID, within_days: int = 30
) -> list[ExpiringItem]:
    cutoff = date.today() + timedelta(days=within_days)
    batches = (
        await session.scalars(
            select(Batch)
            .where(
                Batch.shop_id == shop_id,
                Batch.expiry_date.is_not(None),
                Batch.expiry_date <= cutoff,
            )
            .options(selectinload(Batch.variant).selectinload(ProductVariant.product))
        )
    ).all()
    items: list[ExpiringItem] = []
    for b in batches:
        remaining = await get_batch_stock(session, b.id)
        if remaining <= 0:
            continue
        variant = b.variant
        items.append(
            ExpiringItem(
                batch_id=b.id,
                variant_id=b.variant_id,
                product_name=variant.product.name if variant and variant.product else "",
                variant_name=variant.name if variant else "",
                expiry_date=b.expiry_date,
                remaining_qty=remaining,
            )
        )
    return items


def _line_revenue_expr():
    return SaleItem.unit_price * SaleItem.qty - SaleItem.discount


def _line_cost_expr():
    return func.coalesce(Batch.cost_price, 0) * SaleItem.qty


async def bestsellers(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
    *,
    limit: int = 10,
    metric: str = "revenue",
) -> list[BestsellerItem]:
    start, end = _day_bounds(from_date, to_date)
    revenue = _line_revenue_expr()
    cost = _line_cost_expr()
    qty = func.coalesce(func.sum(SaleItem.qty), 0)
    rev = func.coalesce(func.sum(revenue), 0)
    profit = func.coalesce(func.sum(revenue - cost), 0)
    order_col = rev if metric != "qty" else qty
    rows = (
        await session.execute(
            select(
                SaleItem.variant_id,
                Product.name,
                ProductVariant.name,
                Product.category,
                qty,
                rev,
                profit,
            )
            .join(Sale, Sale.id == SaleItem.sale_id)
            .join(ProductVariant, ProductVariant.id == SaleItem.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Batch, Batch.id == SaleItem.batch_id)
            .where(
                Sale.shop_id == shop_id,
                Sale.created_at >= start,
                Sale.created_at < end,
            )
            .group_by(
                SaleItem.variant_id,
                Product.name,
                ProductVariant.name,
                Product.category,
            )
            .order_by(order_col.desc())
            .limit(limit)
        )
    ).all()
    return [
        BestsellerItem(
            variant_id=r[0],
            product_name=r[1] or "",
            variant_name=r[2] or "",
            category=(r[3] or "").strip() or _UNCATEGORIZED,
            qty_sold=Decimal(r[4] or 0),
            revenue=Decimal(r[5] or 0).quantize(Decimal("0.01")),
            est_profit=Decimal(r[6] or 0).quantize(Decimal("0.01")),
        )
        for r in rows
    ]


async def sales_by_category(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
) -> list[CategorySalesItem]:
    start, end = _day_bounds(from_date, to_date)
    revenue = _line_revenue_expr()
    cost = _line_cost_expr()
    cat_expr = func.coalesce(func.nullif(func.trim(Product.category), ""), _UNCATEGORIZED)
    rows = (
        await session.execute(
            select(
                cat_expr,
                func.coalesce(func.sum(SaleItem.qty), 0),
                func.coalesce(func.sum(revenue), 0),
                func.coalesce(func.sum(revenue - cost), 0),
            )
            .join(Sale, Sale.id == SaleItem.sale_id)
            .join(ProductVariant, ProductVariant.id == SaleItem.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Batch, Batch.id == SaleItem.batch_id)
            .where(
                Sale.shop_id == shop_id,
                Sale.created_at >= start,
                Sale.created_at < end,
            )
            .group_by(cat_expr)
            .order_by(func.coalesce(func.sum(revenue), 0).desc())
        )
    ).all()
    total_rev = sum((Decimal(r[2] or 0) for r in rows), Decimal("0")) or Decimal("1")
    out: list[CategorySalesItem] = []
    for r in rows:
        rev = Decimal(r[2] or 0)
        out.append(
            CategorySalesItem(
                category=str(r[0] or _UNCATEGORIZED),
                qty_sold=Decimal(r[1] or 0),
                revenue=rev.quantize(Decimal("0.01")),
                est_profit=Decimal(r[3] or 0).quantize(Decimal("0.01")),
                share_pct=((rev / total_rev) * Decimal("100")).quantize(Decimal("0.01")),
            )
        )
    return out


async def sales_trend(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
    *,
    grain: str = "month",
) -> list[TrendPoint]:
    start, end = _day_bounds(from_date, to_date)
    grain_key = "day" if grain == "day" else "month"

    def period_fmt(d: object) -> str:
        if grain_key == "day":
            if hasattr(d, "isoformat"):
                return d.isoformat()[:10]  # type: ignore[union-attr]
            return str(d)[:10]
        if hasattr(d, "date"):
            return d.date().isoformat()[:7]  # type: ignore[union-attr]
        if hasattr(d, "isoformat"):
            return d.isoformat()[:7]  # type: ignore[union-attr]
        return str(d)[:7]

    if grain_key == "day":
        period_expr = cast(Sale.created_at, SADate)
        item_period = cast(Sale.created_at, SADate)
        purch_period = PurchaseInvoice.invoice_date
        cost_period = ShopExpense.expense_date
    else:
        period_expr = func.date_trunc("month", Sale.created_at)
        item_period = func.date_trunc("month", Sale.created_at)
        purch_period = func.date_trunc("month", cast(PurchaseInvoice.invoice_date, SADate))
        cost_period = func.date_trunc("month", cast(ShopExpense.expense_date, SADate))

    sale_rows = (
        await session.execute(
            select(
                period_expr.label("period"),
                func.coalesce(func.sum(Sale.total), 0),
                func.count(Sale.id),
            )
            .where(
                Sale.shop_id == shop_id,
                Sale.created_at >= start,
                Sale.created_at < end,
            )
            .group_by(period_expr)
            .order_by(period_expr)
        )
    ).all()

    revenue = _line_revenue_expr()
    cost = _line_cost_expr()
    profit_rows = (
        await session.execute(
            select(
                item_period.label("period"),
                func.coalesce(func.sum(revenue - cost), 0),
            )
            .select_from(SaleItem)
            .join(Sale, Sale.id == SaleItem.sale_id)
            .outerjoin(Batch, Batch.id == SaleItem.batch_id)
            .where(
                Sale.shop_id == shop_id,
                Sale.created_at >= start,
                Sale.created_at < end,
            )
            .group_by(item_period)
        )
    ).all()
    profit_map = {period_fmt(r[0]): Decimal(r[1] or 0) for r in profit_rows}

    purch_rows = (
        await session.execute(
            select(
                purch_period.label("period"),
                func.coalesce(func.sum(PurchaseInvoice.total_amount), 0),
            )
            .where(
                PurchaseInvoice.shop_id == shop_id,
                PurchaseInvoice.invoice_date >= from_date,
                PurchaseInvoice.invoice_date <= to_date,
            )
            .group_by(purch_period)
        )
    ).all()
    purch_map = {period_fmt(r[0]): Decimal(r[1] or 0) for r in purch_rows}

    cost_rows = (
        await session.execute(
            select(
                cost_period.label("period"),
                func.coalesce(func.sum(ShopExpense.amount), 0),
            )
            .where(
                ShopExpense.shop_id == shop_id,
                ShopExpense.expense_date >= from_date,
                ShopExpense.expense_date <= to_date,
            )
            .group_by(cost_period)
        )
    ).all()
    cost_map = {period_fmt(r[0]): Decimal(r[1] or 0) for r in cost_rows}

    points: list[TrendPoint] = []
    for r in sale_rows:
        key = period_fmt(r[0])
        points.append(
            TrendPoint(
                period=key,
                sales=Decimal(r[1] or 0).quantize(Decimal("0.01")),
                profit=profit_map.get(key, Decimal("0")).quantize(Decimal("0.01")),
                bill_count=int(r[2] or 0),
                purchases=purch_map.get(key, Decimal("0")).quantize(Decimal("0.01")),
                costs=cost_map.get(key, Decimal("0")).quantize(Decimal("0.01")),
            )
        )
    return points


async def sales_by_weekday(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
) -> list[WeekdayPoint]:
    start, end = _day_bounds(from_date, to_date)
    dow = func.extract("isodow", Sale.created_at)
    rows = (
        await session.execute(
            select(
                dow.label("dow"),
                func.coalesce(func.sum(Sale.total), 0),
                func.count(Sale.id),
            )
            .where(
                Sale.shop_id == shop_id,
                Sale.created_at >= start,
                Sale.created_at < end,
            )
            .group_by(dow)
            .order_by(dow)
        )
    ).all()
    by_dow = {
        int(r[0]): (Decimal(r[1] or 0), int(r[2] or 0)) for r in rows if r[0] is not None
    }
    out: list[WeekdayPoint] = []
    for i in range(1, 8):
        sales_amt, bills = by_dow.get(i, (Decimal("0"), 0))
        out.append(
            WeekdayPoint(
                weekday=i - 1,
                label=_WEEKDAY_EN[i - 1],
                sales=sales_amt.quantize(Decimal("0.01")),
                bill_count=bills,
            )
        )
    return out


async def returns_summary(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
) -> ReturnsSummary:
    start, end = _day_bounds(from_date, to_date)
    base = [
        Return.shop_id == shop_id,
        Return.created_at >= start,
        Return.created_at < end,
    ]
    return_count = int(
        await session.scalar(select(func.count()).select_from(Return).where(*base)) or 0
    )
    qty_returned = Decimal(
        await session.scalar(select(func.coalesce(func.sum(Return.qty), 0)).where(*base))
        or 0
    )
    refund_amount = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Return.refund_amount), 0)).where(*base)
        )
        or 0
    )
    damaged_count = int(
        await session.scalar(
            select(func.count()).select_from(Return).where(*base, Return.is_damaged.is_(True))
        )
        or 0
    )
    damaged_refund = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(Return.refund_amount), 0)).where(
                *base, Return.is_damaged.is_(True)
            )
        )
        or 0
    )
    return ReturnsSummary(
        return_count=return_count,
        qty_returned=qty_returned,
        refund_amount=refund_amount.quantize(Decimal("0.01")),
        damaged_count=damaged_count,
        damaged_refund=damaged_refund.quantize(Decimal("0.01")),
    )


async def invest_vs_profit(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
) -> InvestVsProfit:
    from app.modules.expenses.service import expense_summary, inventory_valuation

    summary = await sales_summary(session, shop_id, from_date, to_date)
    expenses = await expense_summary(session, shop_id, from_date, to_date)
    inventory = await inventory_valuation(session, shop_id)
    returns = await returns_summary(session, shop_id, from_date, to_date)

    purchases = Decimal(
        await session.scalar(
            select(func.coalesce(func.sum(PurchaseInvoice.total_amount), 0)).where(
                PurchaseInvoice.shop_id == shop_id,
                PurchaseInvoice.invoice_date >= from_date,
                PurchaseInvoice.invoice_date <= to_date,
            )
        )
        or 0
    )
    sales_amt = Decimal(summary.total_sales or 0)
    gross = Decimal(summary.estimated_profit or 0)
    ops = Decimal(expenses.operating_amount or 0)
    loss = Decimal(expenses.loss_amount or 0)
    refunds = Decimal(returns.refund_amount or 0)
    net = gross - ops - loss
    stock_cost = Decimal(inventory.stock_at_cost or 0)
    stock_sell = Decimal(inventory.stock_at_sell or 0)

    def pct(num: Decimal, den: Decimal) -> Decimal:
        if den <= 0:
            return Decimal("0")
        return ((num / den) * Decimal("100")).quantize(Decimal("0.01"))

    return InvestVsProfit(
        stock_at_cost=stock_cost.quantize(Decimal("0.01")),
        stock_at_sell=stock_sell.quantize(Decimal("0.01")),
        purchases_in_period=purchases.quantize(Decimal("0.01")),
        sales=sales_amt.quantize(Decimal("0.01")),
        gross_profit=gross.quantize(Decimal("0.01")),
        operating_costs=ops.quantize(Decimal("0.01")),
        inventory_loss=loss.quantize(Decimal("0.01")),
        returns_refund=refunds.quantize(Decimal("0.01")),
        net_profit=net.quantize(Decimal("0.01")),
        gross_margin_pct=pct(gross, sales_amt),
        roi_on_stock_pct=pct(net, stock_cost),
        roi_on_purchases_pct=pct(net, purchases),
    )


async def insights_analytics(
    session: AsyncSession,
    shop_id: UUID,
    from_date: date,
    to_date: date,
    *,
    grain: str = "month",
    bestseller_limit: int = 10,
) -> InsightsAnalyticsResponse:
    grain_norm = "day" if grain == "day" else "month"
    if grain == "auto":
        grain_norm = "day" if (to_date - from_date).days <= 45 else "month"

    summary = await sales_summary(session, shop_id, from_date, to_date)
    payment_mix = [
        NamedAmount(name="Cash", amount=summary.cash),
        NamedAmount(name="bKash", amount=summary.bkash),
        NamedAmount(name="Nagad", amount=summary.nagad),
        NamedAmount(name="Bank", amount=summary.bank),
        NamedAmount(name="Credit", amount=summary.credit),
    ]
    payment_mix = [p for p in payment_mix if p.amount > 0] or payment_mix

    return InsightsAnalyticsResponse(
        from_date=from_date,
        to_date=to_date,
        grain=grain_norm,
        bestsellers=await bestsellers(
            session, shop_id, from_date, to_date, limit=bestseller_limit
        ),
        by_category=await sales_by_category(session, shop_id, from_date, to_date),
        trend=await sales_trend(session, shop_id, from_date, to_date, grain=grain_norm),
        by_weekday=await sales_by_weekday(session, shop_id, from_date, to_date),
        payment_mix=payment_mix,
        invest_vs_profit=await invest_vs_profit(session, shop_id, from_date, to_date),
        returns=await returns_summary(session, shop_id, from_date, to_date),
    )
