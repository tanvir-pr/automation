from __future__ import annotations

import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from uuid import UUID

import httpx
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import ConflictError, NotFoundError
from app.models.enums import StockMovementType
from app.models.product import Batch, Product, ProductVariant
from app.models.stock import StockMovement
from app.modules.products.imaging import (
    average_hash_hex,
    hamming_distance,
    make_thumb_data_url,
    mock_scan_from_image,
)
from app.modules.products.schemas import (
    MatchedProductBrief,
    ProductCreate,
    ProductListResponse,
    ProductResponse,
    ProductScanRequest,
    ProductScanResponse,
    ProductUpdate,
    VariantCreate,
    VariantResponse,
    VariantUpdate,
)
from app.modules.stock.helpers import get_variant_stock

MATCH_HAMMING_MAX = 10


def _apply_image(product: Product, image_base64: str | None) -> None:
    if not image_base64:
        return
    product.image_phash = average_hash_hex(image_base64)
    product.image_thumb = make_thumb_data_url(image_base64)


async def _variant_response(session: AsyncSession, variant: ProductVariant) -> VariantResponse:
    stock = await get_variant_stock(session, variant.id)
    data = VariantResponse.model_validate(variant)
    return data.model_copy(update={"current_stock": stock})


async def _product_response(session: AsyncSession, product: Product) -> ProductResponse:
    variants = [await _variant_response(session, v) for v in product.variants]
    base = ProductResponse.model_validate(product)
    return base.model_copy(update={"variants": variants})


DEFAULT_CATEGORY = "General"


async def ensure_product_categories(session: AsyncSession, shop_id: UUID) -> int:
    """Backfill missing categories so every product is browsable in quick-sell."""
    rows = (
        await session.scalars(
            select(Product).where(
                Product.shop_id == shop_id,
                or_(Product.category.is_(None), Product.category == "", Product.category == " "),
            )
        )
    ).all()
    for product in rows:
        product.category = DEFAULT_CATEGORY
    if rows:
        await session.commit()
    return len(rows)


async def list_categories(session: AsyncSession, shop_id: UUID) -> list[str]:
    await ensure_product_categories(session, shop_id)
    rows = (
        await session.scalars(
            select(Product.category)
            .where(
                Product.shop_id == shop_id,
                Product.is_active.is_(True),
                Product.category.is_not(None),
            )
            .distinct()
            .order_by(Product.category)
        )
    ).all()
    return [c for c in rows if c]


async def create_product(
    session: AsyncSession, shop_id: UUID, data: ProductCreate
) -> ProductResponse:
    category = (data.category or DEFAULT_CATEGORY).strip() or DEFAULT_CATEGORY
    product = Product(
        shop_id=shop_id,
        name=data.name.strip(),
        category=category,
        unit=data.unit,
        tracks_expiry=data.tracks_expiry,
        description=data.description,
        is_active=True,
    )
    _apply_image(product, data.image_base64)
    for v in data.variants:
        product.variants.append(
            ProductVariant(
                shop_id=shop_id,
                name=v.name.strip(),
                barcode=v.barcode.strip() if v.barcode else None,
                retail_price=v.retail_price,
                dealer_price=v.dealer_price,
                low_stock_threshold=v.low_stock_threshold,
                is_active=True,
            )
        )
    session.add(product)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Barcode already exists or variant name duplicated") from exc

    # Opening stock + cost → batch used for FIFO profit
    if data.opening_qty and data.opening_qty > 0 and product.variants:
        v0 = product.variants[0]
        batch = Batch(
            shop_id=shop_id,
            variant_id=v0.id,
            purchase_invoice_id=None,
            initial_qty=data.opening_qty,
            cost_price=data.opening_cost_price,
            expiry_date=data.opening_expiry_date,
        )
        session.add(batch)
        await session.flush()
        session.add(
            StockMovement(
                shop_id=shop_id,
                variant_id=v0.id,
                batch_id=batch.id,
                movement_type=StockMovementType.adjustment,
                qty=data.opening_qty,
                ref_type="opening_stock",
                ref_id=product.id,
                note="Opening stock on product create",
            )
        )

    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Barcode already exists or variant name duplicated") from exc
    await session.refresh(product, attribute_names=["variants"])
    return await _product_response(session, product)


async def list_products(
    session: AsyncSession,
    shop_id: UUID,
    *,
    q: str | None,
    category: str | None,
    low_stock: bool | None,
    page: int,
    page_size: int,
) -> ProductListResponse:
    stmt = select(Product).where(Product.shop_id == shop_id).options(selectinload(Product.variants))
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(pattern),
                Product.variants.any(ProductVariant.barcode.ilike(pattern)),
                Product.variants.any(ProductVariant.name.ilike(pattern)),
            )
        )
    if category:
        stmt = stmt.where(Product.category == category)

    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = int(await session.scalar(count_stmt) or 0)

    stmt = stmt.order_by(Product.name).offset((page - 1) * page_size).limit(page_size)
    products = (await session.scalars(stmt)).unique().all()

    items: list[ProductResponse] = []
    for product in products:
        resp = await _product_response(session, product)
        if low_stock is True:
            resp = resp.model_copy(
                update={
                    "variants": [
                        v
                        for v in resp.variants
                        if v.current_stock <= v.low_stock_threshold
                    ]
                }
            )
            if not resp.variants:
                continue
        elif low_stock is False:
            pass
        items.append(resp)

    return ProductListResponse(items=items, total=total, page=page, page_size=page_size)


async def get_product(session: AsyncSession, shop_id: UUID, product_id: UUID) -> ProductResponse:
    product = await session.scalar(
        select(Product)
        .where(Product.id == product_id, Product.shop_id == shop_id)
        .options(selectinload(Product.variants))
    )
    if product is None:
        raise NotFoundError("Product not found")
    return await _product_response(session, product)


async def update_product(
    session: AsyncSession, shop_id: UUID, product_id: UUID, data: ProductUpdate
) -> ProductResponse:
    product = await session.scalar(
        select(Product)
        .where(Product.id == product_id, Product.shop_id == shop_id)
        .options(selectinload(Product.variants))
    )
    if product is None:
        raise NotFoundError("Product not found")

    payload = data.model_dump(exclude_unset=True)
    image_b64 = payload.pop("image_base64", None)
    barcode = payload.pop("barcode", None)
    retail_price = payload.pop("retail_price", None)
    dealer_price = payload.pop("dealer_price", None)
    for field, value in payload.items():
        setattr(product, field, value)
    if image_b64:
        _apply_image(product, image_b64)
    if product.variants:
        v0 = product.variants[0]
        if barcode is not None:
            v0.barcode = barcode.strip() or None
        if retail_price is not None:
            v0.retail_price = retail_price
        if dealer_price is not None:
            v0.dealer_price = dealer_price
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Barcode already exists or variant name duplicated") from exc
    await session.refresh(product, attribute_names=["variants"])
    return await _product_response(session, product)


async def _find_image_match(
    session: AsyncSession, shop_id: UUID, phash: str
) -> MatchedProductBrief | None:
    rows = (
        await session.scalars(
            select(Product).where(
                Product.shop_id == shop_id,
                Product.is_active.is_(True),
                Product.image_phash.is_not(None),
            )
        )
    ).all()
    best: Product | None = None
    best_d = 999
    for p in rows:
        d = hamming_distance(phash, p.image_phash or "")
        if d < best_d:
            best_d = d
            best = p
    if best is None or best_d > MATCH_HAMMING_MAX:
        return None
    return MatchedProductBrief(
        id=best.id,
        name=best.name,
        category=best.category,
        unit=best.unit,
        distance=best_d,
        image_thumb=best.image_thumb,
    )


def _parse_decimal(raw: object) -> Decimal:
    try:
        cleaned = re.sub(r"[^\d.]", "", str(raw))
        return Decimal(cleaned) if cleaned else Decimal("0")
    except (InvalidOperation, ValueError):
        return Decimal("0")


async def scan_product(
    session: AsyncSession, shop_id: UUID, data: ProductScanRequest
) -> ProductScanResponse:
    phash = average_hash_hex(data.image_base64)
    matched = await _find_image_match(session, shop_id, phash)

    draft = mock_scan_from_image(data.image_base64)
    provider = "mock"

    if settings.LLM_API_KEY and settings.LLM_BASE_URL:
        prompt = (
            "Extract product packaging label fields as JSON object with keys: "
            "name, barcode, expiry_date (YYYY-MM-DD or null), category_guess, "
            "retail_price, dealer_price, unit, tracks_expiry (bool). "
            "Return ONLY JSON.\n"
            "This is a product package photo for a stationery/general store."
        )
        # Prefer text-only multimodal if provider accepts image URL in content parts
        content: list[dict] = [{"type": "text", "text": prompt}]
        img = data.image_base64.strip()
        if not img.startswith("data:"):
            img = f"data:image/jpeg;base64,{img}"
        content.append({"type": "image_url", "image_url": {"url": img}})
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
            if resp.status_code < 400:
                msg = resp.json()["choices"][0]["message"]["content"] or "{}"
                m = re.search(r"\{.*\}", msg, re.S)
                obj = json.loads(m.group(0) if m else msg)
                exp = obj.get("expiry_date")
                exp_d = date.fromisoformat(exp) if exp else None
                draft = {
                    "name": str(obj.get("name") or draft["name"]),
                    "barcode": obj.get("barcode"),
                    "expiry_date": exp_d,
                    "category_guess": str(obj.get("category_guess") or "General"),
                    "retail_price": str(_parse_decimal(obj.get("retail_price"))),
                    "dealer_price": str(_parse_decimal(obj.get("dealer_price"))),
                    "unit": str(obj.get("unit") or "pcs"),
                    "tracks_expiry": bool(obj.get("tracks_expiry") or bool(exp_d)),
                    "raw_notes": "llm_vision",
                    "image_phash": phash,
                }
                provider = "openai_compatible"
        except Exception:
            provider = "mock"

    exp = draft.get("expiry_date")
    if isinstance(exp, str):
        try:
            exp = date.fromisoformat(exp)
        except ValueError:
            exp = None

    return ProductScanResponse(
        provider=provider,
        name=str(draft.get("name") or "Scanned product"),
        barcode=draft.get("barcode"),
        expiry_date=exp if isinstance(exp, date) or exp is None else None,
        category_guess=str(draft.get("category_guess") or DEFAULT_CATEGORY),
        retail_price=_parse_decimal(draft.get("retail_price")),
        dealer_price=_parse_decimal(draft.get("dealer_price")),
        unit=str(draft.get("unit") or "pcs"),
        tracks_expiry=bool(draft.get("tracks_expiry")),
        image_phash=phash,
        matched_product=matched,
        raw_notes=draft.get("raw_notes"),
    )


async def deactivate_product(
    session: AsyncSession, shop_id: UUID, product_id: UUID
) -> ProductResponse:
    product = await session.scalar(
        select(Product)
        .where(Product.id == product_id, Product.shop_id == shop_id)
        .options(selectinload(Product.variants))
    )
    if product is None:
        raise NotFoundError("Product not found")
    product.is_active = False
    for variant in product.variants:
        variant.is_active = False
    await session.commit()
    await session.refresh(product, attribute_names=["variants"])
    return await _product_response(session, product)


async def add_variant(
    session: AsyncSession, shop_id: UUID, product_id: UUID, data: VariantCreate
) -> VariantResponse:
    product = await session.scalar(
        select(Product).where(Product.id == product_id, Product.shop_id == shop_id)
    )
    if product is None:
        raise NotFoundError("Product not found")

    variant = ProductVariant(
        shop_id=shop_id,
        product_id=product_id,
        name=data.name.strip(),
        barcode=data.barcode.strip() if data.barcode else None,
        retail_price=data.retail_price,
        dealer_price=data.dealer_price,
        low_stock_threshold=data.low_stock_threshold,
        is_active=True,
    )
    session.add(variant)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Barcode already exists or variant name duplicated") from exc
    await session.refresh(variant)
    return await _variant_response(session, variant)


async def generate_barcode(
    session: AsyncSession, shop_id: UUID, variant_id: UUID
) -> VariantResponse:
    """Assign a unique shop-scoped Code128-friendly barcode if missing."""
    import secrets

    variant = await session.scalar(
        select(ProductVariant).where(
            ProductVariant.id == variant_id,
            ProductVariant.shop_id == shop_id,
        )
    )
    if variant is None:
        raise NotFoundError("Variant not found")
    if variant.barcode:
        return await _variant_response(session, variant)

    for _ in range(12):
        # 12-digit numeric code (EAN-like without checksum enforcement)
        code = f"2{secrets.randbelow(10**11):011d}"
        exists = await session.scalar(
            select(ProductVariant.id).where(
                ProductVariant.shop_id == shop_id, ProductVariant.barcode == code
            )
        )
        if exists:
            continue
        variant.barcode = code
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
            continue
        await session.refresh(variant)
        return await _variant_response(session, variant)
    raise ConflictError("Could not generate unique barcode")


async def update_variant(
    session: AsyncSession, shop_id: UUID, variant_id: UUID, data: VariantUpdate
) -> VariantResponse:
    variant = await session.scalar(
        select(ProductVariant).where(
            ProductVariant.id == variant_id,
            ProductVariant.shop_id == shop_id,
        )
    )
    if variant is None:
        raise NotFoundError("Variant not found")

    payload = data.model_dump(exclude_unset=True)
    if "barcode" in payload and payload["barcode"] is not None:
        payload["barcode"] = payload["barcode"].strip()
    for field, value in payload.items():
        setattr(variant, field, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Barcode already exists or variant name duplicated") from exc
    await session.refresh(variant)
    return await _variant_response(session, variant)


async def get_variant_stock_map(
    session: AsyncSession, shop_id: UUID, variant_ids: list[UUID]
) -> dict[UUID, Decimal]:
    result: dict[UUID, Decimal] = {}
    for vid in variant_ids:
        in_shop = await session.scalar(
            select(ProductVariant.id).where(
                ProductVariant.id == vid,
                ProductVariant.shop_id == shop_id,
            )
        )
        if in_shop is None:
            continue
        result[vid] = await get_variant_stock(session, vid)
    return result