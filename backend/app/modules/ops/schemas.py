from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class DailySmsResponse(BaseModel):
    sent: bool
    to_phone: str | None = None
    to_email: str | None = None
    body: str
    sms_log_id: UUID | None = None
    sms_sent: bool = False
    email_sent: bool = False


class OfferSendRequest(BaseModel):
    area: str | None = None
    message: str = Field(min_length=3, max_length=500)
    only_opt_in: bool = True
    channels: list[str] = Field(default_factory=lambda: ["sms"])


class OfferSendResult(BaseModel):
    sent_count: int
    skipped: int
    sample_body: str
    sms_count: int = 0
    email_count: int = 0


class CsvImportLine(BaseModel):
    barcode: str
    qty: Decimal = Field(gt=0)
    cost_price: Decimal = Field(ge=0)
    expiry_date: date | None = None


class CsvImportRequest(BaseModel):
    supplier_id: UUID
    invoice_no: str = Field(min_length=1, max_length=80)
    invoice_date: date
    lines: list[CsvImportLine] = Field(min_length=1)


class OcrInvoiceRequest(BaseModel):
    text: str | None = Field(default=None, max_length=20000)
    image_base64: str | None = None


class OcrInvoiceLine(BaseModel):
    name: str
    qty: Decimal | None = None
    cost_price: Decimal | None = None
    barcode: str | None = None
    expiry_date: date | None = None
    matched_variant_id: UUID | None = None
    matched_label: str | None = None
    match_kind: str | None = None  # barcode | name | none


class OcrInvoiceResponse(BaseModel):
    provider: str
    lines: list[OcrInvoiceLine]
    raw_notes: str | None = None
    matched_count: int = 0
    unmatched_count: int = 0


class CatalogImportRow(BaseModel):
    row_number: int
    name: str | None = None
    barcode: str | None = None
    qty: str | None = None
    cost_price: str | None = None
    retail_price: str | None = None
    dealer_price: str | None = None
    expiry_date: str | None = None
    unit: str | None = None
    category: str | None = None
    size: str | None = None
    color: str | None = None
    pack: str | None = None
    grade: str | None = None
    spec: str | None = None
    action: str = "skip"  # create | update | skip
    matched_variant_id: UUID | None = None
    matched_product_id: UUID | None = None
    errors: list[str] = Field(default_factory=list)
    ok: bool = False


class CatalogImportPreview(BaseModel):
    business_type: str
    required_columns: list[str]
    optional_columns: list[str]
    total_rows: int
    valid_rows: int
    invalid_rows: int
    can_import: bool
    rows: list[CatalogImportRow]


class CatalogImportCommitRequest(BaseModel):
    supplier_id: UUID
    invoice_no: str = Field(min_length=1, max_length=80)
    invoice_date: date
    rows: list[CatalogImportRow] = Field(min_length=1)
