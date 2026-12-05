"""SMS sender — mock or generic HTTP BD gateway; meters usage; OTP-friendly."""

from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.enums import SmsPurpose, UsageKind
from app.models.shop import Shop
from app.models.system import SmsLog
from app.modules.billing.entitlements import shop_allows_sms
from app.modules.billing.usage import record_usage

logger = logging.getLogger(__name__)


async def send_sms(
    session: AsyncSession,
    shop_id: UUID,
    *,
    purpose: SmsPurpose,
    to_phone: str,
    body: str,
    customer_id: UUID | None = None,
    meta: dict[str, Any] | None = None,
) -> SmsLog:
    shop = await session.get(Shop, shop_id)
    if shop is not None and not shop_allows_sms(shop):
        log = SmsLog(
            shop_id=shop_id,
            purpose=purpose,
            to_phone=to_phone,
            body=body,
            provider_status="blocked_past_due",
            provider_ref="entitlement",
            customer_id=customer_id,
            meta={**(meta or {}), "blocked": True},
        )
        session.add(log)
        await session.flush()
        return log

    # Cost control: daily summary SMS only if explicitly opted in via meta/settings
    if purpose == SmsPurpose.daily_summary:
        opted = bool((meta or {}).get("opt_in"))
        if not opted:
            log = SmsLog(
                shop_id=shop_id,
                purpose=purpose,
                to_phone=to_phone,
                body=body,
                provider_status="skipped_no_opt_in",
                provider_ref="policy",
                customer_id=customer_id,
                meta={**(meta or {}), "skipped": True},
            )
            session.add(log)
            await session.flush()
            return log

    status = "mock_sent"
    ref = "mock-local"
    provider = settings.SMS_PROVIDER.lower().strip()

    try:
        if provider == "http" and settings.SMS_API_URL and settings.SMS_API_KEY:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.post(
                    settings.SMS_API_URL,
                    headers={"Authorization": f"Bearer {settings.SMS_API_KEY}"},
                    json={
                        "to": to_phone,
                        "message": body,
                        "sender_id": settings.SMS_SENDER_ID,
                    },
                )
                status = "sent" if res.status_code < 400 else "failed"
                ref = (res.text or "")[:120]
        else:
            logger.info("SMS mock to=%s purpose=%s", to_phone, purpose.value)
    except Exception as exc:  # noqa: BLE001
        status, ref = "failed", str(exc)[:120]
        logger.exception("SMS send failed")

    log = SmsLog(
        shop_id=shop_id,
        purpose=purpose,
        to_phone=to_phone,
        body=body,
        provider_status=status,
        provider_ref=ref,
        customer_id=customer_id,
        meta={**(meta or {}), "provider": provider},
    )
    session.add(log)
    await session.flush()

    if status in ("sent", "mock_sent"):
        try:
            await record_usage(
                session,
                shop_id=shop_id,
                kind=UsageKind.sms,
                quantity=1,
                meta={"purpose": purpose.value, "to": to_phone},
                commit=False,
            )
        except Exception:  # noqa: BLE001
            pass
    return log
