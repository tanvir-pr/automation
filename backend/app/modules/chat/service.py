"""Chat orchestration: LLM ↔ tools loop (max rounds)."""

from __future__ import annotations

import json
import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.llm import ChatMessage, MockLLMClient, OpenAICompatibleClient, get_llm_client
from app.integrations.llm.client import LLMError
from app.models.user import User
from app.modules.chat.prompts import SYSTEM_PROMPT
from app.modules.chat.schemas import ChatRequest, ChatResponse, ToolInvocation
from app.modules.chat.tool_defs import tools_for_role
from app.modules.chat.tool_executors import execute_tool

MAX_TOOL_ROUNDS = 4

# Guaranteed path: SMS/WhatsApp draft requests must never return blank.
_SMS_INTENT = re.compile(
    r"(?:\bSMS\b|\bsms\b|এসএমএস|whats?\s*app|হোয়াটসঅ্যাপ|মেসেজ\s*খসড়া|"
    r"খসড়া\s*(?:বানা|লেখ|তৈরি)|draft\s*(?:a\s*)?(?:due\s*)?(?:reminder\s*)?(?:sms|message|whatsapp)|"
    r"(?:বাকি|due).{0,40}(?:sms|এসএমএস|মেসেজ|মনে\s*করা)|"
    r"(?:sms|এসএমএস|মেসেজ).{0,20}(?:পাঠা|লেখ|বানা|খসড়া|draft|reminder))",
    re.I,
)
_OFFER_INTENT = re.compile(r"অফার|offer|প্রমো", re.I)
_THANKS_INTENT = re.compile(r"ধন্যবাদ|thank\s*you|thanks", re.I)


def _sms_kind(message: str) -> str:
    if _OFFER_INTENT.search(message):
        return "offer"
    if _THANKS_INTENT.search(message) and not re.search(r"বাকি|due", message, re.I):
        return "thank_you"
    return "due_reminder"


def _customer_query_from_message(message: str) -> str | None:
    """Pull a name/phone hint from free text for draft_customer_message."""
    phone = re.search(r"01[3-9]\d{8}", message)
    if phone:
        return phone.group(0)
    known = re.search(r"(করিম|করীম|karim|রহিমা|rahima)", message, re.I)
    if known:
        return known.group(1)
    # "করিমকে SMS" / "SMS for Karim Store"
    m = re.search(
        r"(?:for|to)\s+([A-Za-z][A-Za-z .'-]{1,40})(?:\s|$)",
        message,
        re.I,
    )
    if m:
        name = m.group(1).strip(" .,")
        if name.lower() not in {"sms", "due", "reminder", "draft", "message", "whatsapp"}:
            return name
    m2 = re.search(
        r"([A-Za-z\u0980-\u09FF]{2,40})কে\s*(?:sms|এসএমএস|মেসেজ)",
        message,
        re.I,
    )
    if m2:
        name = m2.group(1).strip()
        if name.lower() not in {"sms", "due", "বাকি", "কাস্টমার", "customer", "message"}:
            return name
    return None


async def _sms_draft_reply(
    session: AsyncSession, user: User, message: str
) -> ChatResponse:
    kind = _sms_kind(message)
    args: dict = {"kind": kind}
    q = _customer_query_from_message(message)
    if q:
        args["customer_query"] = q
    raw = await execute_tool(session, user, "draft_customer_message", args)
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        data = {}
    body = str(data.get("body") or "").strip()
    phone = data.get("phone")
    name = data.get("customer_name") or "কাস্টমার"
    if not body:
        body = "প্রিয় কাস্টমার, আপনার বাকি পরিশোধ করুন। — Dokan"
    reply = (
        f"SMS খসড়া প্রস্তুত ({name})"
        + (f" · {phone}" if phone else "")
        + ":\n\n"
        + body
        + "\n\n"
        + "এটি শুধু খসড়া — পাঠাতে Customers বা Ops পেজ ব্যবহার করুন।"
    )
    return ChatResponse(
        reply=reply,
        tools_used=[
            ToolInvocation(
                name="draft_customer_message",
                arguments=args,
                result_preview=raw[:8000],
            )
        ],
        provider="sms_shortcut",
    )


async def _run_loop(
    session: AsyncSession,
    user: User,
    messages: list[ChatMessage],
    tools: list,
    client: OpenAICompatibleClient | MockLLMClient,
    provider: str,
) -> ChatResponse:
    tools_used: list[ToolInvocation] = []

    try:
        for _ in range(MAX_TOOL_ROUNDS):
            response = await client.chat(messages, tools=tools)
            assistant = response.message
            messages.append(assistant)

            if not assistant.tool_calls:
                reply = (assistant.content or "").strip() or "উত্তর তৈরি করা যায়নি।"
                return ChatResponse(reply=reply, tools_used=tools_used, provider=provider)

            for call in assistant.tool_calls:
                result = await execute_tool(session, user, call.name, call.arguments)
                tools_used.append(
                    ToolInvocation(
                        name=call.name,
                        arguments=call.arguments,
                        result_preview=result[:8000],
                    )
                )
                messages.append(
                    ChatMessage(
                        role="tool",
                        content=result,
                        tool_call_id=call.id,
                        name=call.name,
                    )
                )

        final = await client.chat(messages, tools=None)
        reply = (final.message.content or "").strip()
        if not reply:
            reply = "টুল চালানো হয়েছে, কিন্তু চূড়ান্ত উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।"
        return ChatResponse(reply=reply, tools_used=tools_used, provider=provider)
    except LLMError:
        # If tools already ran, summarize with the offline mock instead of failing blank.
        if tools_used:
            mock_final = await MockLLMClient().chat(messages, tools=None)
            reply = (mock_final.message.content or "").strip()
            if not reply or "{" in reply:
                names = ", ".join(t.name.replace("_", " ") for t in tools_used[-3:])
                reply = (
                    "নিচের কার্ডে দোকানের তথ্য সহজ করে দেখানো হয়েছে"
                    + (f" ({names})." if names else ".")
                )
            return ChatResponse(reply=reply, tools_used=tools_used, provider=provider)
        raise


async def chat(session: AsyncSession, user: User, body: ChatRequest) -> ChatResponse:
    from app.models.enums import UsageKind
    from app.modules.billing.usage import record_usage

    message = (body.message or "").strip()

    # Fast, reliable SMS/WhatsApp draft — LLM timeouts/empty replies were breaking this path.
    if message and _SMS_INTENT.search(message):
        try:
            result = await _sms_draft_reply(session, user, message)
        except Exception:  # noqa: BLE001
            result = ChatResponse(
                reply=(
                    "SMS খসড়া তৈরি করা যায়নি। Customers পেজ থেকে বাকি রিমাইন্ডার পাঠান, "
                    "বা আবার চেষ্টা করুন।"
                ),
                tools_used=[],
                provider="sms_shortcut_error",
            )
    else:
        client = get_llm_client()
        provider = "mock" if isinstance(client, MockLLMClient) else "openai_compatible"
        tools = tools_for_role(user.role)

        base_messages: list[ChatMessage] = [ChatMessage(role="system", content=SYSTEM_PROMPT)]
        for turn in body.history:
            base_messages.append(ChatMessage(role=turn.role, content=turn.content))
        base_messages.append(ChatMessage(role="user", content=message or body.message))

        try:
            result = await _run_loop(session, user, list(base_messages), tools, client, provider)
        except LLMError:
            # Quota / thought_signature / transport failures → keep portal answering via mock.
            if isinstance(client, MockLLMClient):
                raise
            result = await _run_loop(
                session, user, list(base_messages), tools, MockLLMClient(), "mock_fallback"
            )

    if not (result.reply or "").strip():
        result = result.model_copy(
            update={"reply": "উত্তর তৈরি করা যায়নি। আবার একটু অন্যভাবে জিজ্ঞেস করুন।"}
        )

    try:
        await record_usage(
            session,
            shop_id=user.shop_id,
            kind=UsageKind.llm,
            quantity=1,
            meta={"provider": result.provider, "tools": result.tools_used},
            commit=True,
        )
    except Exception:  # noqa: BLE001 — never hide a good reply behind billing telemetry
        pass
    return result
