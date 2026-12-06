from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


BUILTIN_CATEGORIES: list[tuple[str, str, str]] = [
    ("rent", "Rent", "ভাড়া"),
    ("electricity", "Electricity", "বিদ্যুৎ"),
    ("salary", "Salary / wages", "বেতন / মজুরি"),
    ("transport", "Transport", "পরিবহন"),
    ("packaging", "Packaging", "প্যাকেজিং"),
    ("internet", "Internet / mobile", "ইন্টারনেট / মোবাইল"),
    ("gas_fuel", "Gas / fuel", "গ্যাস / জ্বালানি"),
    ("maintenance", "Repair / maintenance", "মেরামত / রক্ষণাবেক্ষণ"),
    ("license_tax", "License / tax", "লাইসেন্স / ট্যাক্স"),
    ("marketing", "Marketing", "মার্কেটিং"),
    ("bank_charge", "Bank charges", "ব্যাংক চার্জ"),
    ("misc", "Miscellaneous", "অন্যান্য"),
]

# kept for inventory_loss only — not selectable as normal cost
RESERVED_CATEGORIES = {"inventory_loss"}

EXPENSE_CATEGORIES = [c[0] for c in BUILTIN_CATEGORIES] + ["inventory_loss"]

LOSS_REASONS = ["expired", "damaged", "theft", "other"]


class ExpenseCategoryItem(BaseModel):
    code: str
    label_en: str
    label_bn: str
    source: str  # builtin | custom
    id: UUID | None = None
    is_active: bool = True


class ExpenseCategoryCreate(BaseModel):
    label_en: str = Field(min_length=1, max_length=120)
    label_bn: str | None = Field(default=None, max_length=120)
    code: str | None = Field(default=None, min_length=2, max_length=40)


class ExpenseCategoryList(BaseModel):
    items: list[ExpenseCategoryItem]
    loss_reasons: list[str]
    # backwards compat for older clients
    categories: list[str]


class ExpenseCreate(BaseModel):
    category: str = Field(min_length=2, max_length=40)
    title: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0)
    expense_date: date
    payment_method: str | None = Field(default="cash", max_length=20)
    note: str | None = Field(default=None, max_length=1000)


class ExpenseUpdate(BaseModel):
    category: str | None = Field(default=None, min_length=2, max_length=40)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    amount: Decimal | None = Field(default=None, gt=0)
    expense_date: date | None = None
    payment_method: str | None = Field(default=None, max_length=20)
    note: str | None = Field(default=None, max_length=1000)


class InventoryLossCreate(BaseModel):
    variant_id: UUID
    qty: Decimal = Field(gt=0)
    reason: str = Field(pattern=r"^(expired|damaged|theft|other)$")
    expense_date: date
    note: str | None = Field(default=None, max_length=1000)


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    category: str
    title: str
    amount: Decimal
    expense_date: date
    payment_method: str | None
    note: str | None
    reason: str | None = None
    variant_id: UUID | None = None
    product_name: str | None = None
    variant_name: str | None = None
    qty: Decimal | None = None
    unit_cost: Decimal | None = None
    created_at: datetime


class ExpenseCategoryTotal(BaseModel):
    category: str
    total: Decimal
    count: int


class ExpenseSummary(BaseModel):
    from_date: date
    to_date: date
    total_amount: Decimal
    loss_amount: Decimal
    operating_amount: Decimal
    by_category: list[ExpenseCategoryTotal]


class InventoryValuation(BaseModel):
    sku_count: int
    total_qty: Decimal
    stock_at_cost: Decimal
    stock_at_sell: Decimal
    estimated_margin: Decimal


class ShopFinanceSnapshot(BaseModel):
    inventory: InventoryValuation
    expenses_month: ExpenseSummary
    expenses_today: ExpenseSummary
