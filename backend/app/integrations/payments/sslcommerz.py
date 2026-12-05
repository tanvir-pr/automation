"""SSLCommerz session init + validation (sandbox or live)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

import httpx

from app.core.config import settings


def _base_url() -> str:
    if settings.SSLCOMMERZ_IS_SANDBOX:
        return "https://sandbox.sslcommerz.com"
    return "https://securepay.sslcommerz.com"


async def init_payment(
    *,
    amount_bdt: float,
    tran_id: str,
    success_url: str,
    fail_url: str,
    cancel_url: str,
    ipn_url: str,
    cus_name: str,
    cus_email: str,
    cus_phone: str,
    product_name: str = "Dokan Assistant subscription",
) -> dict[str, Any]:
    if not settings.SSLCOMMERZ_STORE_ID or not settings.SSLCOMMERZ_STORE_PASSWORD:
        return {
            "status": "FAILED",
            "failedreason": "SSLCommerz credentials not configured",
            "sandbox_fallback": True,
        }

    payload = {
        "store_id": settings.SSLCOMMERZ_STORE_ID,
        "store_passwd": settings.SSLCOMMERZ_STORE_PASSWORD,
        "total_amount": f"{amount_bdt:.2f}",
        "currency": "BDT",
        "tran_id": tran_id,
        "success_url": success_url,
        "fail_url": fail_url,
        "cancel_url": cancel_url,
        "ipn_url": ipn_url,
        "cus_name": cus_name[:50] or "Shop Owner",
        "cus_email": cus_email or "billing@example.com",
        "cus_add1": "Dhaka",
        "cus_city": "Dhaka",
        "cus_country": "Bangladesh",
        "cus_phone": cus_phone or "01700000000",
        "shipping_method": "NO",
        "product_name": product_name[:50],
        "product_category": "SaaS",
        "product_profile": "non-physical-goods",
    }
    url = f"{_base_url()}/gwprocess/v4/api.php"
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(url, data=payload)
        res.raise_for_status()
        data = res.json()
    return data


async def validate_payment(*, val_id: str) -> dict[str, Any]:
    if not settings.SSLCOMMERZ_STORE_ID or not settings.SSLCOMMERZ_STORE_PASSWORD:
        return {"status": "INVALID"}
    url = f"{_base_url()}/validator/api/validationserverAPI.php"
    params = {
        "val_id": val_id,
        "store_id": settings.SSLCOMMERZ_STORE_ID,
        "store_passwd": settings.SSLCOMMERZ_STORE_PASSWORD,
        "format": "json",
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.get(url, params=params)
        res.raise_for_status()
        return res.json()


def make_tran_id(order_id: UUID) -> str:
    return f"DKN{order_id.hex[:16].upper()}"
