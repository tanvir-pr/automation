"""Daily SMS, offers, CSV import helpers, invoice OCR (Gemini or mock)."""

from __future__ import annotations

import csv
import io
import json
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from uuid import UUID

import httpx
from openpyxl import load_workbook
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import BusinessRuleError, NotFoundError
from app.integrations.notify import send_email, send_sms
from app.models.customer import Customer
from app.models.enums import SmsPurpose
from app.models.product import Product, ProductVariant
from app.models.shop import Shop
from app.models.user import User
from app.modules.ops.import_rules import HEADER_ALIASES, rules_for
from app.modules.ops.schemas import (
    CatalogImportCommitRequest,
    CatalogImportPreview,
    CatalogImportRow,
    CsvImportLine,
    CsvImportRequest,
    DailySmsResponse,
    OcrInvoiceLine,
    OcrInvoiceRequest,
    OcrInvoiceResponse,
    OfferSendRequest,
    OfferSendResult,
)
from app.modules.products.schemas import ProductCreate, ProductUpdate, VariantCreate
from app.modules.products import service as products_service
from app.modules.reports.service import sales_summary as report_sales_summary
from app.modules.stock.schemas import PurchaseCreate, PurchaseLineCreate, PurchaseResponse
from app.modules.stock.service import create_purchase


async def send_daily_summary_sms(
    session: AsyncSession, user: User, to_phone: str | None = None
) -> DailySmsResponse:
    """Back-compat wrapper — prefers SMS only."""
    return await send_daily_summary(
        session, user, to_phone=to_phone, via_sms=True, via_email=False
    )


async def send_daily_summary(
    session: AsyncSession,
    user: User,
    *,
    to_phone: str | None = None,
    to_email: str | None = None,
    via_sms: bool = True,
    via_email: bool = False,
) -> DailySmsResponse:
    today = date.today()
    summary = await report_sales_summary(session, user.shop_id, today, today)
    phone = (to_phone or "").strip() or None
    email_addr = (to_email or "").strip() or None

    body = (
        f"Dokan daily: sales ৳{summary.total_sales}, "
        f"points discount ৳{summary.total_points_discount}, "
        f"profit ৳{summary.estimated_profit}, "
        f"bills {summary.bill_count}, cash ৳{summary.cash}, "
        f"bKash ৳{summary.bkash}, Nagad ৳{summary.nagad}, credit ৳{summary.credit}."
    )
    sms_log_id = None
    sms_sent = False
    email_sent = False

    if via_sms:
        if not phone:
            phone = "01711001100"
        log = await send_sms(
            session,
            user.shop_id,
            purpose=SmsPurpose.daily_summary,
            to_phone=phone,
            body=body,
            meta={"from_date": str(today), "to_date": str(today), "opt_in": True},
        )
        sms_log_id = log.id
        sms_sent = log.provider_status in ("sent", "mock_sent")

    if via_email and email_addr:
        await send_email(
            session,
            user.shop_id,
            to_email=email_addr,
            subject=f"Dokan daily · {today}",
            body=body,
            meta={"kind": "daily_summary", "from_date": str(today)},
        )
        email_sent = True

    await session.commit()
    return DailySmsResponse(
        sent=sms_sent or email_sent,
        to_phone=phone,
        to_email=email_addr,
        body=body,
        sms_log_id=sms_log_id,
        sms_sent=sms_sent,
        email_sent=email_sent,
    )


async def send_offers(
    session: AsyncSession, shop_id: UUID, data: OfferSendRequest
) -> OfferSendResult:
    stmt = select(Customer).where(Customer.shop_id == shop_id)
    if data.area:
        stmt = stmt.where(Customer.area == data.area)
    if data.only_opt_in:
        stmt = stmt.where(Customer.offer_opt_in.is_(True))
    customers = (await session.scalars(stmt)).all()
    channels = {c.lower() for c in (data.channels or ["sms"])}
    sent = 0
    skipped = 0
    sms_count = 0
    email_count = 0
    for c in customers:
        did = False
        if "sms" in channels and c.phone:
            await send_sms(
                session,
                shop_id,
                purpose=SmsPurpose.offer,
                to_phone=c.phone,
                body=data.message,
                customer_id=c.id,
                meta={"area": c.area},
            )
            sms_count += 1
            did = True
        if (
            "email" in channels
            and c.email
            and "@customer.local" not in (c.email or "")
        ):
            await send_email(
                session,
                shop_id,
                to_email=c.email,
                subject="Dokan offer",
                body=data.message,
                customer_id=c.id,
                meta={"area": c.area, "kind": "offer"},
            )
            email_count += 1
            did = True
        if did:
            sent += 1
        else:
            skipped += 1
    await session.commit()
    return OfferSendResult(
        sent_count=sent,
        skipped=skipped,
        sample_body=data.message,
        sms_count=sms_count,
        email_count=email_count,
    )


async def import_purchase_csv(
    session: AsyncSession, user: User, data: CsvImportRequest
):
    lines: list[PurchaseLineCreate] = []
    for row in data.lines:
        variant = await session.scalar(
            select(ProductVariant).where(
                ProductVariant.shop_id == user.shop_id,
                ProductVariant.barcode == row.barcode.strip(),
            )
        )
        if variant is None:
            raise NotFoundError(f"Barcode not found: {row.barcode}")
        lines.append(
            PurchaseLineCreate(
                variant_id=variant.id,
                qty=row.qty,
                cost_price=row.cost_price,
                expiry_date=row.expiry_date,
            )
        )
    return await create_purchase(
        session,
        user.shop_id,
        PurchaseCreate(
            supplier_id=data.supplier_id,
            invoice_no=data.invoice_no,
            invoice_date=data.invoice_date,
            lines=lines,
        ),
        user,
    )


def _parse_decimal(raw: str | None) -> Decimal | None:
    if raw is None:
        return None
    try:
        cleaned = re.sub(r"[^\d.]", "", str(raw))
        return Decimal(cleaned) if cleaned else None
    except (InvalidOperation, ValueError):
        return None


def _mock_ocr_from_text(text: str) -> OcrInvoiceResponse:
    lines: list[OcrInvoiceLine] = []
    for raw in text.splitlines():
        raw = raw.strip()
        if not raw or raw.startswith("#"):
            continue
        # barcode,qty,cost[,expiry] OR name qty cost
        parts = [p.strip() for p in re.split(r"[,|\t]+", raw) if p.strip()]
        if len(parts) >= 3 and re.match(r"^[A-Za-z0-9\-]+$", parts[0]):
            qty = _parse_decimal(parts[1])
            cost = _parse_decimal(parts[2])
            expiry = None
            if len(parts) >= 4:
                try:
                    expiry = date.fromisoformat(parts[3])
                except ValueError:
                    expiry = None
            lines.append(
                OcrInvoiceLine(
                    name=parts[0],
                    barcode=parts[0],
                    qty=qty,
                    cost_price=cost,
                    expiry_date=expiry,
                )
            )
        elif len(parts) >= 3:
            lines.append(
                OcrInvoiceLine(
                    name=parts[0],
                    qty=_parse_decimal(parts[1]),
                    cost_price=_parse_decimal(parts[2]),
                )
            )
    if not lines:
        lines = [
            OcrInvoiceLine(name="Glue Stick 20g", qty=Decimal("20"), cost_price=Decimal("35")),
            OcrInvoiceLine(name="Ball Pen Red", qty=Decimal("100"), cost_price=Decimal("8")),
        ]
    return OcrInvoiceResponse(provider="mock", lines=lines, raw_notes="Parsed locally")


async def _match_ocr_lines(
    session: AsyncSession, shop_id: UUID, lines: list[OcrInvoiceLine]
) -> list[OcrInvoiceLine]:
    """Attach catalog variant matches by barcode then fuzzy name."""
    out: list[OcrInvoiceLine] = []
    for line in lines:
        matched_id = None
        matched_label = None
        match_kind = "none"
        if line.barcode:
            variant = await session.scalar(
                select(ProductVariant)
                .options(selectinload(ProductVariant.product))
                .where(
                    ProductVariant.shop_id == shop_id,
                    ProductVariant.barcode == line.barcode.strip(),
                    ProductVariant.is_active.is_(True),
                )
                .limit(1)
            )
            if variant is not None:
                matched_id = variant.id
                matched_label = f"{variant.product.name if variant.product else ''} · {variant.name}".strip(
                    " ·"
                )
                match_kind = "barcode"
        if matched_id is None and line.name:
            pattern = f"%{line.name.strip()}%"
            variant = await session.scalar(
                select(ProductVariant)
                .join(Product, Product.id == ProductVariant.product_id)
                .options(selectinload(ProductVariant.product))
                .where(
                    ProductVariant.shop_id == shop_id,
                    ProductVariant.is_active.is_(True),
                    Product.is_active.is_(True),
                    or_(
                        Product.name.ilike(pattern),
                        ProductVariant.name.ilike(pattern),
                        ProductVariant.barcode.ilike(pattern),
                    ),
                )
                .limit(1)
            )
            if variant is not None:
                matched_id = variant.id
                matched_label = f"{variant.product.name if variant.product else ''} · {variant.name}".strip(
                    " ·"
                )
                match_kind = "name"
        out.append(
            line.model_copy(
                update={
                    "matched_variant_id": matched_id,
                    "matched_label": matched_label,
                    "match_kind": match_kind,
                }
            )
        )
    return out


async def ocr_invoice(
    data: OcrInvoiceRequest,
    *,
    session: AsyncSession | None = None,
    shop_id: UUID | None = None,
) -> OcrInvoiceResponse:
    text = (data.text or "").strip()
    image = (data.image_base64 or "").strip() or None

    if not settings.LLM_API_KEY or not settings.LLM_BASE_URL:
        result = _mock_ocr_from_text(text)
    else:
        prompt = (
            "Extract purchase invoice lines as JSON array with keys: "
            "name, qty, cost_price, barcode, expiry_date (YYYY-MM-DD or null). "
            "Return ONLY JSON. Do not invent lines that are not visible."
        )
        if text:
            prompt += f"\n\nInvoice text:\n{text}"
        content: list[dict] | str
        if image:
            img = image if image.startswith("data:") else f"data:image/jpeg;base64,{image}"
            content = [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": img}},
            ]
        else:
            content = prompt
        payload = {
            "model": settings.LLM_MODEL or "gemini-2.0-flash",
            "messages": [{"role": "user", "content": content}],
        }
        url = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {settings.LLM_API_KEY}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
            if resp.status_code >= 400:
                result = _mock_ocr_from_text(text)
            else:
                raw = resp.json()["choices"][0]["message"]["content"] or "[]"
                match = re.search(r"\[.*\]", raw, re.S)
                raw_list = json.loads(match.group(0) if match else raw)
                lines = []
                for item in raw_list:
                    expiry = item.get("expiry_date")
                    exp = date.fromisoformat(expiry) if expiry else None
                    lines.append(
                        OcrInvoiceLine(
                            name=str(item.get("name") or "item"),
                            qty=_parse_decimal(str(item.get("qty")))
                            if item.get("qty") is not None
                            else None,
                            cost_price=_parse_decimal(str(item.get("cost_price")))
                            if item.get("cost_price") is not None
                            else None,
                            barcode=item.get("barcode"),
                            expiry_date=exp,
                        )
                    )
                result = OcrInvoiceResponse(
                    provider="openai_compatible",
                    lines=lines or _mock_ocr_from_text(text).lines,
                    raw_notes="llm_vision" if image else "llm_text",
                )
        except Exception:
            result = _mock_ocr_from_text(text)

    if session is not None and shop_id is not None and result.lines:
        matched = await _match_ocr_lines(session, shop_id, result.lines)
        matched_count = sum(1 for x in matched if x.matched_variant_id)
        result = result.model_copy(
            update={
                "lines": matched,
                "matched_count": matched_count,
                "unmatched_count": len(matched) - matched_count,
            }
        )
    return result


def parse_csv_text(csv_text: str) -> list[CsvImportLine]:
    lines: list[CsvImportLine] = []
    for i, raw in enumerate(csv_text.splitlines()):
        raw = raw.strip()
        if not raw or raw.lower().startswith("barcode"):
            continue
        parts = [p.strip() for p in raw.split(",")]
        if len(parts) < 3:
            raise BusinessRuleError(f"Bad CSV line {i + 1}: need barcode,qty,cost")
        expiry = None
        if len(parts) >= 4 and parts[3]:
            expiry = date.fromisoformat(parts[3])
        lines.append(
            CsvImportLine(
                barcode=parts[0],
                qty=Decimal(parts[1]),
                cost_price=Decimal(parts[2]),
                expiry_date=expiry,
            )
        )
    if not lines:
        raise BusinessRuleError("CSV has no data rows")
    return lines


def _norm_header(h: str) -> str | None:
    key = re.sub(r"\s+", " ", (h or "").strip().lower())
    key = key.replace("_", " ")
    # also try underscore form
    alias = HEADER_ALIASES.get(key) or HEADER_ALIASES.get(key.replace(" ", "_"))
    return alias


def _cell_str(v: object) -> str | None:
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    s = str(v).strip()
    return s or None


def _parse_table_rows(headers: list[str], data_rows: list[list[object]]) -> list[dict[str, str]]:
    mapped: list[str | None] = [_norm_header(h) for h in headers]
    if not any(mapped):
        raise BusinessRuleError(
            "No recognizable headers. Use: name, barcode, qty, cost_price, retail_price, …"
        )
    out: list[dict[str, str]] = []
    for raw in data_rows:
        if not any(_cell_str(c) for c in raw):
            continue
        row: dict[str, str] = {}
        for idx, key in enumerate(mapped):
            if not key or idx >= len(raw):
                continue
            val = _cell_str(raw[idx])
            if val is not None:
                row[key] = val
        if row:
            out.append(row)
    if not out:
        raise BusinessRuleError("File has no data rows")
    return out


def parse_import_bytes(filename: str, content: bytes) -> list[dict[str, str]]:
    name = (filename or "").lower()
    if name.endswith((".xlsx", ".xlsm")):
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows_iter = ws.iter_rows(values_only=True)
        try:
            header_row = next(rows_iter)
        except StopIteration as exc:
            raise BusinessRuleError("Excel sheet is empty") from exc
        headers = [str(c) if c is not None else "" for c in header_row]
        data = [list(r) for r in rows_iter]
        wb.close()
        return _parse_table_rows(headers, data)

    # CSV / TSV / text
    text = content.decode("utf-8-sig", errors="ignore")
    sample = text[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.reader(io.StringIO(text), dialect)
    rows = list(reader)
    if not rows:
        raise BusinessRuleError("CSV is empty")
    headers = rows[0]
    # Legacy format without headers: barcode,qty,cost[,expiry]
    if _norm_header(headers[0] or "") is None and len(headers) >= 3:
        legacy: list[dict[str, str]] = []
        for parts in rows:
            if not parts or not str(parts[0]).strip():
                continue
            if str(parts[0]).strip().lower() in ("barcode", "name", "product"):
                continue
            row = {
                "barcode": str(parts[0]).strip(),
                "qty": str(parts[1]).strip() if len(parts) > 1 else "",
                "cost_price": str(parts[2]).strip() if len(parts) > 2 else "",
            }
            if len(parts) > 3 and str(parts[3]).strip():
                row["expiry_date"] = str(parts[3]).strip()
            legacy.append(row)
        if not legacy:
            raise BusinessRuleError("CSV has no data rows")
        return legacy
    return _parse_table_rows(headers, rows[1:])


def _parse_dec(raw: str | None) -> Decimal | None:
    if raw is None or str(raw).strip() == "":
        return None
    try:
        cleaned = re.sub(r"[^\d.\-]", "", str(raw))
        return Decimal(cleaned) if cleaned not in ("", "-", ".", "-.") else None
    except (InvalidOperation, ValueError):
        return None


def _parse_date(raw: str | None) -> date | None:
    if not raw:
        return None
    s = str(raw).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(s[:10], fmt).date()
        except ValueError:
            continue
    try:
        return date.fromisoformat(s[:10])
    except ValueError:
        return None


def required_columns_for(business_type) -> list[str]:
    rules = rules_for(business_type)
    cols = ["name", "qty", "cost_price"]
    if rules.require_barcode:
        cols.append("barcode")
    if rules.require_retail:
        cols.append("retail_price")
    if rules.require_dealer:
        cols.append("dealer_price")
    if rules.require_cost:
        # product cost already covered by cost_price for purchase
        pass
    if rules.require_expiry:
        cols.append("expiry_date")
    cols.extend(rules.required_attrs)
    # unique preserve order
    seen: set[str] = set()
    out: list[str] = []
    for c in cols:
        if c not in seen:
            seen.add(c)
            out.append(c)
    return out


def optional_columns_for(business_type) -> list[str]:
    opts = [
        "barcode",
        "unit",
        "category",
        "retail_price",
        "dealer_price",
        "expiry_date",
        "size",
        "color",
        "pack",
        "grade",
        "spec",
    ]
    req = set(required_columns_for(business_type))
    return [c for c in opts if c not in req]


async def preview_catalog_import(
    session: AsyncSession, user: User, filename: str, content: bytes
) -> CatalogImportPreview:
    shop = await session.get(Shop, user.shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    rules = rules_for(shop.business_type)
    raw_rows = parse_import_bytes(filename, content)
    required = required_columns_for(shop.business_type)
    optional = [c for c in optional_columns_for(shop.business_type) if c not in required]

    validated: list[CatalogImportRow] = []
    for i, data in enumerate(raw_rows, start=2):  # 1-based header → data from row 2
        errors: list[str] = []
        name = (data.get("name") or "").strip() or None
        barcode = (data.get("barcode") or "").strip() or None
        qty_s = data.get("qty")
        cost_s = data.get("cost_price")
        retail_s = data.get("retail_price")
        dealer_s = data.get("dealer_price")
        expiry_s = data.get("expiry_date")
        unit = (data.get("unit") or "").strip() or None
        category = (data.get("category") or "").strip() or None
        attrs = {
            "size": (data.get("size") or "").strip() or None,
            "color": (data.get("color") or "").strip() or None,
            "pack": (data.get("pack") or "").strip() or None,
            "grade": (data.get("grade") or "").strip() or None,
            "spec": (data.get("spec") or "").strip() or None,
        }

        if not name and not barcode:
            errors.append("name or barcode required")
        if not name:
            errors.append("name is required")

        qty = _parse_dec(qty_s)
        if qty is None or qty <= 0:
            errors.append("qty must be a number > 0")
        cost = _parse_dec(cost_s)
        if cost is None or cost < 0:
            errors.append("cost_price is required")
        if rules.require_cost and (cost is None):
            errors.append("cost_price is required for this shop type")

        retail = _parse_dec(retail_s)
        dealer = _parse_dec(dealer_s)
        if rules.require_retail and retail is None:
            errors.append("retail_price (sell price) is required")
        if rules.require_dealer and dealer is None:
            errors.append("dealer_price is required")
        if rules.require_barcode and not barcode:
            errors.append("barcode is required")

        expiry = _parse_date(expiry_s)
        if expiry_s and expiry is None:
            errors.append("expiry_date must be YYYY-MM-DD")
        if rules.require_expiry and expiry is None:
            errors.append("expiry_date is required")

        for attr in rules.required_attrs:
            if not attrs.get(attr):
                errors.append(f"{attr} is required")

        matched_variant: ProductVariant | None = None
        matched_product: Product | None = None
        if barcode:
            matched_variant = await session.scalar(
                select(ProductVariant)
                .options(selectinload(ProductVariant.product))
                .where(
                    ProductVariant.shop_id == user.shop_id,
                    ProductVariant.barcode == barcode,
                    ProductVariant.is_active.is_(True),
                )
            )
            if matched_variant:
                matched_product = matched_variant.product
        if matched_variant is None and name:
            matched_product = await session.scalar(
                select(Product).where(
                    Product.shop_id == user.shop_id,
                    func.lower(Product.name) == name.lower(),
                    Product.is_active.is_(True),
                )
            )
            if matched_product:
                matched_variant = await session.scalar(
                    select(ProductVariant)
                    .where(
                        ProductVariant.product_id == matched_product.id,
                        ProductVariant.is_active.is_(True),
                    )
                    .order_by(ProductVariant.created_at.asc())
                    .limit(1)
                )

        action = "update" if matched_variant else "create"
        ok = len(errors) == 0
        if not ok:
            action = "skip"

        validated.append(
            CatalogImportRow(
                row_number=i,
                name=name,
                barcode=barcode,
                qty=qty_s,
                cost_price=cost_s,
                retail_price=retail_s,
                dealer_price=dealer_s,
                expiry_date=expiry.isoformat() if expiry else expiry_s,
                unit=unit or rules.default_unit,
                category=category or rules.default_category,
                size=attrs["size"],
                color=attrs["color"],
                pack=attrs["pack"],
                grade=attrs["grade"],
                spec=attrs["spec"],
                action=action,
                matched_variant_id=matched_variant.id if matched_variant else None,
                matched_product_id=matched_product.id if matched_product else None,
                errors=errors,
                ok=ok,
            )
        )

    valid = sum(1 for r in validated if r.ok)
    invalid = len(validated) - valid
    return CatalogImportPreview(
        business_type=shop.business_type.value,
        required_columns=required,
        optional_columns=optional,
        total_rows=len(validated),
        valid_rows=valid,
        invalid_rows=invalid,
        can_import=invalid == 0 and valid > 0,
        rows=validated,
    )


def _variant_label(row: CatalogImportRow) -> str:
    parts = [p for p in [row.size, row.color, row.pack, row.grade, row.spec] if p]
    return " / ".join(parts) if parts else "Default"


async def commit_catalog_import(
    session: AsyncSession, user: User, body: CatalogImportCommitRequest
) -> PurchaseResponse:
    if any(not r.ok for r in body.rows):
        raise BusinessRuleError("Import blocked: fix every missing/invalid field first")
    if not body.rows:
        raise BusinessRuleError("No rows to import")

    shop = await session.get(Shop, user.shop_id)
    if shop is None:
        raise NotFoundError("Shop not found")
    rules = rules_for(shop.business_type)

    purchase_lines: list[PurchaseLineCreate] = []

    for row in body.rows:
        qty = _parse_dec(row.qty)
        cost = _parse_dec(row.cost_price)
        retail = _parse_dec(row.retail_price) or Decimal("0")
        dealer = _parse_dec(row.dealer_price) or Decimal("0")
        expiry = _parse_date(row.expiry_date)
        assert qty is not None and cost is not None

        if row.matched_variant_id:
            variant = await session.scalar(
                select(ProductVariant)
                .options(selectinload(ProductVariant.product))
                .where(
                    ProductVariant.id == row.matched_variant_id,
                    ProductVariant.shop_id == user.shop_id,
                )
            )
            if variant is None:
                raise NotFoundError(f"Variant missing for row {row.row_number}")
            product = variant.product
            upd = ProductUpdate(
                name=(row.name or product.name).strip(),
                category=(row.category or product.category or rules.default_category).strip(),
                unit=(row.unit or product.unit or rules.default_unit).strip(),
                tracks_expiry=True if expiry or rules.require_expiry else product.tracks_expiry,
            )
            if row.barcode:
                upd.barcode = row.barcode
            if row.retail_price is not None and str(row.retail_price).strip() != "":
                upd.retail_price = retail
            if row.dealer_price is not None and str(row.dealer_price).strip() != "":
                upd.dealer_price = dealer
            await products_service.update_product(session, user.shop_id, product.id, upd)
            # update_product commits — re-fetch variant id still valid
            purchase_lines.append(
                PurchaseLineCreate(
                    variant_id=variant.id,
                    qty=qty,
                    cost_price=cost,
                    expiry_date=expiry,
                )
            )
        else:
            created = await products_service.create_product(
                session,
                user.shop_id,
                ProductCreate(
                    name=(row.name or "").strip(),
                    category=(row.category or rules.default_category).strip(),
                    unit=(row.unit or rules.default_unit).strip(),
                    tracks_expiry=bool(expiry) or rules.require_expiry,
                    opening_cost_price=Decimal("0"),
                    opening_qty=Decimal("0"),
                    variants=[
                        VariantCreate(
                            name=_variant_label(row),
                            barcode=row.barcode,
                            retail_price=retail,
                            dealer_price=dealer,
                            low_stock_threshold=Decimal("0"),
                        )
                    ],
                ),
            )
            v0 = created.variants[0]
            purchase_lines.append(
                PurchaseLineCreate(
                    variant_id=v0.id,
                    qty=qty,
                    cost_price=cost,
                    expiry_date=expiry,
                )
            )

    return await create_purchase(
        session,
        user.shop_id,
        PurchaseCreate(
            supplier_id=body.supplier_id,
            invoice_no=body.invoice_no,
            invoice_date=body.invoice_date,
            lines=purchase_lines,
        ),
        user,
    )
