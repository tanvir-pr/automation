from __future__ import annotations

import re
from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import BusinessRuleError, ConflictError, NotFoundError
from app.models.enums import StockMovementType
from app.models.expense import ExpenseCategory, ShopExpense
from app.models.product import Batch, Product, ProductVariant
from app.models.stock import StockMovement
from app.models.user import User
from app.modules.expenses.schemas import (
    BUILTIN_CATEGORIES,
    LOSS_REASONS,
    RESERVED_CATEGORIES,
    ExpenseCategoryCreate,
    ExpenseCategoryItem,
    ExpenseCategoryList,
    ExpenseCategoryTotal,
    ExpenseCreate,
    ExpenseResponse,
    ExpenseSummary,
    ExpenseUpdate,
    InventoryLossCreate,
    InventoryValuation,
    ShopFinanceSnapshot,
)
from app.modules.stock.helpers import allocate_fifo, get_batch_stock, get_variant_stock


def _slugify_code(value: str) -> str:
    raw = (value or "").strip().lower()
    raw = re.sub(r"[^a-z0-9]+", "_", raw)
    raw = raw.strip("_")[:36]
    if raw:
        return raw
    # Bangla / non-latin labels → stable short code
    import hashlib

    digest = hashlib.sha1(value.encode("utf-8")).hexdigest()[:8]
    return f"cat_{digest}"


async def _custom_codes(session: AsyncSession, shop_id: UUID, *, active_only: bool = True) -> set[str]:
    stmt = select(ExpenseCategory.code).where(ExpenseCategory.shop_id == shop_id)
    if active_only:
        stmt = stmt.where(ExpenseCategory.is_active.is_(True))
    rows = (await session.scalars(stmt)).all()
    return {str(c).lower() for c in rows}


async def _validate_category(session: AsyncSession, shop_id: UUID, category: str) -> str:
    c = category.strip().lower().replace(" ", "_")
    if c in RESERVED_CATEGORIES:
        raise BusinessRuleError("Use inventory-loss endpoint for নষ্ট/মেয়াদোত্তীর্ণ stock write-off")
    builtin = {code for code, _, _ in BUILTIN_CATEGORIES}
    if c in builtin:
        return c
    customs = await _custom_codes(session, shop_id, active_only=True)
    if c in customs:
        return c
    raise BusinessRuleError(
        "Unknown category. Pick a built-in one or add a custom category first."
    )


async def list_category_items(session: AsyncSession, shop_id: UUID) -> ExpenseCategoryList:
    items: list[ExpenseCategoryItem] = [
        ExpenseCategoryItem(
            code=code,
            label_en=en,
            label_bn=bn,
            source="builtin",
        )
        for code, en, bn in BUILTIN_CATEGORIES
    ]
    customs = (
        await session.scalars(
            select(ExpenseCategory)
            .where(ExpenseCategory.shop_id == shop_id, ExpenseCategory.is_active.is_(True))
            .order_by(ExpenseCategory.label_en.asc())
        )
    ).all()
    for row in customs:
        items.append(
            ExpenseCategoryItem(
                id=row.id,
                code=row.code,
                label_en=row.label_en,
                label_bn=row.label_bn,
                source="custom",
                is_active=row.is_active,
            )
        )
    return ExpenseCategoryList(
        items=items,
        loss_reasons=LOSS_REASONS,
        categories=[i.code for i in items],
    )


async def create_category(
    session: AsyncSession, shop_id: UUID, data: ExpenseCategoryCreate
) -> ExpenseCategoryItem:
    label_en = data.label_en.strip()
    label_bn = (data.label_bn or label_en).strip()
    if not label_en:
        raise BusinessRuleError("Category name is required")
    code = _slugify_code(data.code or label_en)
    if code in RESERVED_CATEGORIES or code == "inventory_loss":
        raise BusinessRuleError("This category code is reserved")
    builtin = {c for c, _, _ in BUILTIN_CATEGORIES}
    if code in builtin:
        raise BusinessRuleError("Built-in category already exists — pick another name/code")

    existing = await session.scalar(
        select(ExpenseCategory).where(
            ExpenseCategory.shop_id == shop_id,
            ExpenseCategory.code == code,
        )
    )
    if existing:
        if existing.is_active:
            raise ConflictError("Category code already exists")
        existing.is_active = True
        existing.label_en = label_en
        existing.label_bn = label_bn
        await session.commit()
        await session.refresh(existing)
        return ExpenseCategoryItem(
            id=existing.id,
            code=existing.code,
            label_en=existing.label_en,
            label_bn=existing.label_bn,
            source="custom",
        )

    row = ExpenseCategory(
        shop_id=shop_id,
        code=code,
        label_en=label_en,
        label_bn=label_bn,
        is_active=True,
    )
    session.add(row)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Category code already exists") from exc
    await session.refresh(row)
    return ExpenseCategoryItem(
        id=row.id,
        code=row.code,
        label_en=row.label_en,
        label_bn=row.label_bn,
        source="custom",
    )


async def deactivate_category(session: AsyncSession, shop_id: UUID, category_id: UUID) -> None:
    row = await session.scalar(
        select(ExpenseCategory).where(
            ExpenseCategory.id == category_id,
            ExpenseCategory.shop_id == shop_id,
        )
    )
    if row is None:
        raise NotFoundError("Category not found")
    row.is_active = False
    await session.commit()


async def _response(session: AsyncSession, row: ShopExpense) -> ExpenseResponse:
    product_name = None
    variant_name = None
    if row.variant_id:
        variant = await session.scalar(
            select(ProductVariant)
            .options(selectinload(ProductVariant.product))
            .where(ProductVariant.id == row.variant_id)
        )
        if variant:
            variant_name = variant.name
            product_name = variant.product.name if variant.product else None
    return ExpenseResponse(
        id=row.id,
        category=row.category,
        title=row.title,
        amount=row.amount,
        expense_date=row.expense_date,
        payment_method=row.payment_method,
        note=row.note,
        reason=row.reason,
        variant_id=row.variant_id,
        product_name=product_name,
        variant_name=variant_name,
        qty=row.qty,
        unit_cost=row.unit_cost,
        created_at=row.created_at,
    )


async def list_expenses(
    session: AsyncSession,
    shop_id: UUID,
    *,
    from_date: date | None = None,
    to_date: date | None = None,
    category: str | None = None,
    limit: int = 200,
) -> list[ExpenseResponse]:
    stmt = select(ShopExpense).where(ShopExpense.shop_id == shop_id)
    if from_date:
        stmt = stmt.where(ShopExpense.expense_date >= from_date)
    if to_date:
        stmt = stmt.where(ShopExpense.expense_date <= to_date)
    if category:
        stmt = stmt.where(ShopExpense.category == category.strip().lower())
    stmt = stmt.order_by(ShopExpense.expense_date.desc(), ShopExpense.created_at.desc()).limit(limit)
    rows = (await session.scalars(stmt)).all()
    return [await _response(session, r) for r in rows]


async def create_expense(
    session: AsyncSession, shop_id: UUID, data: ExpenseCreate, user: User
) -> ExpenseResponse:
    category = await _validate_category(session, shop_id, data.category)
    pay_method = (data.payment_method or "cash").strip() or "cash"
    row = ShopExpense(
        shop_id=shop_id,
        category=category,
        title=data.title.strip(),
        amount=data.amount,
        expense_date=data.expense_date,
        payment_method=pay_method,
        note=(data.note or "").strip() or None,
        created_by=user.id,
    )
    session.add(row)
    await session.flush()
    from app.modules.money.service import apply_delta

    await apply_delta(
        session,
        shop_id,
        method=pay_method,
        delta=-Decimal(data.amount),
        ref_type="expense",
        ref_id=row.id,
        note=f"{category}: {row.title}",
        user_id=user.id,
    )
    await session.commit()
    await session.refresh(row)
    return await _response(session, row)


async def update_expense(
    session: AsyncSession, shop_id: UUID, expense_id: UUID, data: ExpenseUpdate
) -> ExpenseResponse:
    row = await session.scalar(
        select(ShopExpense).where(ShopExpense.id == expense_id, ShopExpense.shop_id == shop_id)
    )
    if row is None:
        raise NotFoundError("Expense not found")
    if row.category == "inventory_loss":
        raise BusinessRuleError("Inventory loss entries cannot be edited — delete and re-enter")
    payload = data.model_dump(exclude_unset=True)
    if "category" in payload and payload["category"] is not None:
        payload["category"] = await _validate_category(session, shop_id, payload["category"])
    if "title" in payload and payload["title"] is not None:
        payload["title"] = payload["title"].strip()
    if "note" in payload and payload["note"] is not None:
        payload["note"] = payload["note"].strip() or None
    for k, v in payload.items():
        setattr(row, k, v)
    await session.commit()
    await session.refresh(row)
    return await _response(session, row)


async def delete_expense(session: AsyncSession, shop_id: UUID, expense_id: UUID) -> None:
    row = await session.scalar(
        select(ShopExpense).where(ShopExpense.id == expense_id, ShopExpense.shop_id == shop_id)
    )
    if row is None:
        raise NotFoundError("Expense not found")
    if row.category == "inventory_loss":
        raise BusinessRuleError(
            "Inventory loss already reduced stock — delete not allowed (record a note adjustment instead)"
        )
    await session.delete(row)
    await session.commit()


async def create_inventory_loss(
    session: AsyncSession, shop_id: UUID, data: InventoryLossCreate, user: User
) -> ExpenseResponse:
    variant = await session.scalar(
        select(ProductVariant)
        .options(selectinload(ProductVariant.product))
        .where(ProductVariant.id == data.variant_id, ProductVariant.shop_id == shop_id)
    )
    if variant is None:
        raise NotFoundError("Product variant not found")

    available = await get_variant_stock(session, data.variant_id)
    if data.qty > available:
        raise BusinessRuleError(f"স্টকে মাত্র {available} আছে")

    allocations = await allocate_fifo(session, data.variant_id, data.qty)
    total_cost = Decimal("0")
    for batch_id, take in allocations:
        unit = Decimal("0")
        if batch_id:
            batch = await session.get(Batch, batch_id)
            if batch:
                unit = Decimal(batch.cost_price)
        total_cost += take * unit
        session.add(
            StockMovement(
                shop_id=shop_id,
                variant_id=data.variant_id,
                batch_id=batch_id,
                movement_type=StockMovementType.damage,
                qty=-take,
                ref_type="inventory_loss",
                user_id=user.id,
                branch_id=user.branch_id,
                note=f"{data.reason}: {data.note or ''}".strip(": "),
            )
        )

    unit_avg = (total_cost / data.qty).quantize(Decimal("0.01")) if data.qty else Decimal("0")
    pname = variant.product.name if variant.product else "Product"
    title = f"{pname} · {variant.name} ({data.reason})"
    row = ShopExpense(
        shop_id=shop_id,
        category="inventory_loss",
        title=title[:200],
        amount=total_cost.quantize(Decimal("0.01")),
        expense_date=data.expense_date,
        payment_method=None,
        note=(data.note or "").strip() or None,
        reason=data.reason,
        variant_id=variant.id,
        qty=data.qty,
        unit_cost=unit_avg,
        created_by=user.id,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return await _response(session, row)


async def expense_summary(
    session: AsyncSession, shop_id: UUID, from_date: date, to_date: date
) -> ExpenseSummary:
    rows = (
        await session.execute(
            select(
                ShopExpense.category,
                func.coalesce(func.sum(ShopExpense.amount), 0),
                func.count(ShopExpense.id),
            )
            .where(
                ShopExpense.shop_id == shop_id,
                ShopExpense.expense_date >= from_date,
                ShopExpense.expense_date <= to_date,
            )
            .group_by(ShopExpense.category)
        )
    ).all()
    by_cat = [
        ExpenseCategoryTotal(category=c, total=Decimal(str(t)), count=int(n)) for c, t, n in rows
    ]
    total = sum((x.total for x in by_cat), Decimal("0"))
    loss = next((x.total for x in by_cat if x.category == "inventory_loss"), Decimal("0"))
    return ExpenseSummary(
        from_date=from_date,
        to_date=to_date,
        total_amount=total,
        loss_amount=loss,
        operating_amount=total - loss,
        by_category=sorted(by_cat, key=lambda x: x.total, reverse=True),
    )


async def inventory_valuation(session: AsyncSession, shop_id: UUID) -> InventoryValuation:
    variants = (
        await session.scalars(
            select(ProductVariant)
            .join(Product, Product.id == ProductVariant.product_id)
            .where(
                ProductVariant.shop_id == shop_id,
                ProductVariant.is_active.is_(True),
                Product.is_active.is_(True),
            )
        )
    ).all()

    sku_count = 0
    total_qty = Decimal("0")
    at_cost = Decimal("0")
    at_sell = Decimal("0")

    for v in variants:
        qty = await get_variant_stock(session, v.id)
        if qty <= 0:
            continue
        sku_count += 1
        total_qty += qty
        at_sell += qty * Decimal(v.retail_price)

        remaining = qty
        batches = (
            await session.scalars(
                select(Batch)
                .where(Batch.variant_id == v.id)
                .order_by(Batch.expiry_date.asc().nulls_last(), Batch.created_at.asc())
            )
        ).all()
        for batch in batches:
            bq = await get_batch_stock(session, batch.id)
            if bq <= 0:
                continue
            take = min(bq, remaining)
            at_cost += take * Decimal(batch.cost_price)
            remaining -= take
            if remaining <= 0:
                break
        if remaining > 0:
            last_cost = Decimal(batches[-1].cost_price) if batches else Decimal("0")
            at_cost += remaining * last_cost

    return InventoryValuation(
        sku_count=sku_count,
        total_qty=total_qty,
        stock_at_cost=at_cost.quantize(Decimal("0.01")),
        stock_at_sell=at_sell.quantize(Decimal("0.01")),
        estimated_margin=(at_sell - at_cost).quantize(Decimal("0.01")),
    )


async def finance_snapshot(session: AsyncSession, shop_id: UUID) -> ShopFinanceSnapshot:
    today = date.today()
    month_start = today.replace(day=1)
    return ShopFinanceSnapshot(
        inventory=await inventory_valuation(session, shop_id),
        expenses_month=await expense_summary(session, shop_id, month_start, today),
        expenses_today=await expense_summary(session, shop_id, today, today),
    )
