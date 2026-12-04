from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.customer import Customer
from app.models.enums import DeliveryStatus
from app.models.logistics import Delivery, Van
from app.models.sales import Sale
from app.modules.logistics.schemas import (
    DeliveryCreate,
    DeliveryResponse,
    DeliveryUpdate,
    VanCreate,
    VanResponse,
)


async def list_vans(session: AsyncSession, shop_id: UUID) -> list[VanResponse]:
    rows = (
        await session.scalars(
            select(Van).where(Van.shop_id == shop_id).order_by(Van.name)
        )
    ).all()
    return [VanResponse.model_validate(v) for v in rows]


async def create_van(session: AsyncSession, shop_id: UUID, data: VanCreate) -> VanResponse:
    from sqlalchemy.exc import IntegrityError

    from app.core.errors import ConflictError

    van = Van(
        shop_id=shop_id,
        name=data.name.strip(),
        plate_no=(data.plate_no.strip() if data.plate_no else None),
        driver_name=data.driver_name,
        branch_id=data.branch_id,
        is_active=True,
    )
    session.add(van)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("Van plate already exists") from exc
    await session.refresh(van)
    return VanResponse.model_validate(van)


async def list_deliveries(session: AsyncSession, shop_id: UUID) -> list[DeliveryResponse]:
    rows = (
        await session.scalars(
            select(Delivery)
            .where(Delivery.shop_id == shop_id)
            .order_by(Delivery.created_at.desc())
            .limit(100)
        )
    ).all()
    return [DeliveryResponse.model_validate(d) for d in rows]


async def create_delivery(
    session: AsyncSession, shop_id: UUID, data: DeliveryCreate
) -> DeliveryResponse:
    van = await session.scalar(
        select(Van).where(Van.id == data.van_id, Van.shop_id == shop_id)
    )
    if van is None:
        raise NotFoundError("Van not found")
    if data.customer_id is not None:
        customer = await session.scalar(
            select(Customer).where(
                Customer.id == data.customer_id,
                Customer.shop_id == shop_id,
            )
        )
        if customer is None:
            raise NotFoundError("Customer not found")
    if data.sale_id is not None:
        sale = await session.scalar(
            select(Sale).where(Sale.id == data.sale_id, Sale.shop_id == shop_id)
        )
        if sale is None:
            raise NotFoundError("Sale not found")
    delivery = Delivery(
        shop_id=shop_id,
        van_id=data.van_id,
        customer_id=data.customer_id,
        sale_id=data.sale_id,
        destination=data.destination,
        note=data.note,
        status=DeliveryStatus.pending,
    )
    session.add(delivery)
    await session.commit()
    await session.refresh(delivery)
    return DeliveryResponse.model_validate(delivery)


async def update_delivery(
    session: AsyncSession, shop_id: UUID, delivery_id: UUID, data: DeliveryUpdate
) -> DeliveryResponse:
    delivery = await session.scalar(
        select(Delivery).where(Delivery.id == delivery_id, Delivery.shop_id == shop_id)
    )
    if delivery is None:
        raise NotFoundError("Delivery not found")
    delivery.status = data.status
    if data.note is not None:
        delivery.note = data.note
    now = datetime.now(timezone.utc)
    if data.status == DeliveryStatus.in_transit and delivery.dispatched_at is None:
        delivery.dispatched_at = now
    if data.status == DeliveryStatus.delivered:
        delivery.delivered_at = now
        if delivery.dispatched_at is None:
            delivery.dispatched_at = now
    await session.commit()
    await session.refresh(delivery)
    return DeliveryResponse.model_validate(delivery)