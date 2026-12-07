from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class MoneyAccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    kind: str
    name: str
    balance: Decimal
    is_system: bool


class MoneyLedgerEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    account_id: UUID
    account_kind: str | None = None
    account_name: str | None = None
    delta: Decimal
    balance_after: Decimal
    ref_type: str
    ref_id: UUID | None = None
    note: str | None = None
    created_at: datetime


class MoneyTransferRequest(BaseModel):
    from_kind: str = Field(min_length=2, max_length=20)
    to_kind: str = Field(min_length=2, max_length=20)
    amount: Decimal = Field(gt=0)
    note: str | None = Field(default=None, max_length=240)


class MoneyAdjustRequest(BaseModel):
    kind: str = Field(min_length=2, max_length=20)
    balance: Decimal = Field(ge=0)
    note: str | None = Field(default=None, max_length=240)


class MoneySnapshot(BaseModel):
    accounts: list[MoneyAccountResponse]
    total: Decimal
