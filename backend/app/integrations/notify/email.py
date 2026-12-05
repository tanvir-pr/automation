"""Email sender — Resend / SMTP / mock; always writes email_logs."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.system import EmailLog

logger = logging.getLogger(__name__)


async def _send_resend(*, to_email: str, subject: str, body: str) -> tuple[str, str]:
    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.EMAIL_API_KEY}"},
            json={
                "from": settings.EMAIL_FROM,
                "to": [to_email],
                "subject": subject,
                "text": body,
            },
        )
        if res.status_code >= 400:
            return "failed", res.text[:120]
        data = res.json()
        return "sent", str(data.get("id") or "resend")


def _send_smtp(*, to_email: str, subject: str, body: str) -> tuple[str, str]:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to_email
    msg.set_content(body)
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as smtp:
        smtp.starttls()
        if settings.SMTP_USER:
            smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        smtp.send_message(msg)
    return "sent", "smtp"


async def send_email(
    session: AsyncSession,
    shop_id: UUID | None,
    *,
    to_email: str,
    subject: str,
    body: str,
    customer_id: UUID | None = None,
    meta: dict[str, Any] | None = None,
) -> EmailLog:
    to = to_email.strip().lower()
    status = "mock_sent"
    ref = "mock-local"
    provider = settings.EMAIL_PROVIDER.lower().strip()

    try:
        if provider == "resend" and settings.EMAIL_API_KEY:
            status, ref = await _send_resend(to_email=to, subject=subject, body=body)
        elif provider == "smtp" and settings.SMTP_HOST:
            status, ref = _send_smtp(to_email=to, subject=subject, body=body)
        else:
            status, ref = "mock_sent", "mock-local"
            logger.info("EMAIL mock to=%s subject=%s", to, subject)
    except Exception as exc:  # noqa: BLE001
        status, ref = "failed", str(exc)[:120]
        logger.exception("EMAIL send failed")

    log = EmailLog(
        shop_id=shop_id,
        to_email=to,
        subject=subject,
        body=body,
        provider_status=status,
        provider_ref=ref,
        customer_id=customer_id,
        meta={**(meta or {}), "provider": provider},
    )
    # shop_id may be required NOT NULL after migration — use default shop if None
    if shop_id is None:
        from app.tenant import DEFAULT_SHOP_ID

        log.shop_id = DEFAULT_SHOP_ID
    session.add(log)
    await session.flush()
    return log
