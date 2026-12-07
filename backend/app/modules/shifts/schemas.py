from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ShiftOpenRequest(BaseModel):
    opening_cash: Decimal = Field(..., ge=0, description="Cash in drawer when shift starts")
    branch_id: UUID | None = None


class CashCloseRequest(BaseModel):
    counted_cash: Decimal = Field(..., ge=0, description="Physical cash counted at close")
    note: str | None = None


class CashClosingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    shift_id: UUID
    expected_cash: Decimal
    counted_cash: Decimal
    difference: Decimal
    note: str | None
    created_at: datetime


class ShiftResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    user_name: str | None = None
    branch_id: UUID | None
    opened_at: datetime
    closed_at: datetime | None
    opening_cash: Decimal
    is_open: bool = True
    cash_closing: CashClosingResponse | None = None


class ShiftSummaryResponse(BaseModel):
    shift_id: UUID
    user_id: UUID | None = None
    user_name: str | None = None
    opening_cash: Decimal
    cash_sales: Decimal
    bkash_sales: Decimal
    nagad_sales: Decimal
    bank_sales: Decimal = Decimal("0")
    credit_sales: Decimal
    points_discount: Decimal = Decimal("0")
    bill_discount: Decimal = Decimal("0")
    expected_cash: Decimal
    current_cash: Decimal
    bill_count: int
    is_open: bool = True


class ShiftTodayItem(BaseModel):
    id: UUID
    user_id: UUID
    user_name: str
    opened_at: datetime
    closed_at: datetime | None
    is_open: bool
    opening_cash: Decimal
    current_cash: Decimal
    counted_cash: Decimal | None = None
    difference: Decimal | None = None
    cash_sales: Decimal
    bill_count: int


class ShiftsTodayResponse(BaseModel):
    date: str
    open_count: int
    closed_count: int
    shifts: list[ShiftTodayItem]
