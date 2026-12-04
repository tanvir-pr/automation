"""Seed admin + staff users (Step 3). Idempotent by email."""

import asyncio

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.enums import ShopStatus, UserRole
from app.models.shop import Shop
from app.models.user import User
from app.tenant import DEFAULT_SHOP_ID

SEED_USERS = [
    {
        "name": "Shop Owner",
        "email": "admin@dokan.example",
        "password": "Admin123!",
        "role": UserRole.admin,
    },
    {
        "name": "Manager Salma",
        "email": "manager@dokan.example",
        "password": "Manager123!",
        "role": UserRole.manager,
    },
    {
        "name": "Cashier Rahim",
        "email": "staff@dokan.example",
        "password": "Staff123!",
        "role": UserRole.staff,
    },
]


async def _ensure_default_shop(session) -> Shop:
    shop = await session.get(Shop, DEFAULT_SHOP_ID)
    if shop:
        return shop
    shop = Shop(
        id=DEFAULT_SHOP_ID,
        name="Default Shop",
        slug="default",
        status=ShopStatus.active,
        billing_email="owner@example.com",
    )
    session.add(shop)
    await session.flush()
    print("  default shop")
    return shop


async def main() -> None:
    async with AsyncSessionLocal() as session:
        await _ensure_default_shop(session)
        for item in SEED_USERS:
            existing = await session.scalar(select(User).where(User.email == item["email"]))
            if existing:
                if existing.shop_id != DEFAULT_SHOP_ID:
                    existing.shop_id = DEFAULT_SHOP_ID
                print(f"skip {item['email']} (exists, role={existing.role.value})")
                continue
            user = User(
                shop_id=DEFAULT_SHOP_ID,
                name=item["name"],
                email=item["email"],
                password_hash=hash_password(item["password"]),
                role=item["role"],
                is_active=True,
            )
            session.add(user)
            print(f"created {item['email']} role={item['role'].value}")
        await session.commit()
    print("seed_users done")


if __name__ == "__main__":
    asyncio.run(main())