"""Cross-tenant isolation — Shop A must not read Shop B resources."""

from __future__ import annotations

import uuid

import httpx
import pytest
from httpx import ASGITransport

from app.main import app


async def _signup(client: httpx.AsyncClient, slug: str) -> tuple[str, dict]:
    email = f"{slug}-{uuid.uuid4().hex[:8]}@example.com"
    res = await client.post(
        "/api/v1/auth/signup-shop",
        json={
            "shop_name": f"Shop {slug}",
            "shop_slug": f"{slug}-{uuid.uuid4().hex[:6]}",
            "owner_name": f"Owner {slug}",
            "email": email,
            "password": "TestPass123!",
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    me = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200, me.text
    return token, me.json()


async def _create_product(client: httpx.AsyncClient, token: str, name: str) -> dict:
    res = await client.post(
        "/api/v1/products",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": name,
            "category": "General",
            "unit": "pcs",
            "tracks_expiry": False,
            "variants": [
                {
                    "name": "Default",
                    "barcode": None,
                    "retail_price": "10.00",
                    "dealer_price": "8.00",
                    "low_stock_threshold": "0",
                }
            ],
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


async def _create_customer(client: httpx.AsyncClient, token: str, phone: str) -> dict:
    res = await client.post(
        "/api/v1/customers",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": f"Cust {phone}",
            "phone": phone,
            "email": f"{phone}@cust.example",
            "credit_limit": "0",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


@pytest.mark.asyncio
async def test_cross_tenant_product_and_customer_isolated():
    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        token_a, me_a = await _signup(client, "a")
        token_b, me_b = await _signup(client, "b")
        assert me_a["shop_id"] != me_b["shop_id"]

        product_a = await _create_product(client, token_a, "Pen A")
        customer_a = await _create_customer(client, token_a, f"017{uuid.uuid4().hex[:8]}")

        list_b = await client.get(
            "/api/v1/products",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert list_b.status_code == 200
        ids_b = {p["id"] for p in list_b.json()["items"]}
        assert product_a["id"] not in ids_b

        stolen = await client.get(
            f"/api/v1/products/{product_a['id']}",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert stolen.status_code in (403, 404), stolen.text

        stolen_c = await client.get(
            f"/api/v1/customers/{customer_a['id']}",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert stolen_c.status_code in (403, 404), stolen_c.text
