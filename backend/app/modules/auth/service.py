
import re
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import ConflictError, ForbiddenError, NotFoundError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.enums import ShopStatus, UserRole
from app.models.shop import Shop, StaffInvite
from app.models.user import User
from app.modules.auth.schemas import (
    AcceptInviteRequest,
    InviteResponse,
    InviteStaffRequest,
    LoginRequest,
    SignupShopRequest,
    TokenResponse,
    UserResponse,
)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:80] or "shop"


async def get_user_by_id(session: AsyncSession, user_id: UUID) -> User | None:
    return await session.scalar(
        select(User)
        .options(selectinload(User.shop))
        .where(User.id == user_id)
    )


def _user_response(user: User) -> UserResponse:
    return UserResponse.model_validate(user)


async def signup_shop(session: AsyncSession, data: SignupShopRequest) -> TokenResponse:
    email = data.email.lower()
    existing = await session.scalar(select(User).where(User.email == email))
    if existing:
        raise ConflictError("Email already registered")

    base_slug = _slugify(data.shop_slug or data.shop_name)
    slug = base_slug
    n = 1
    while await session.scalar(select(Shop.id).where(Shop.slug == slug)):
        n += 1
        slug = f"{base_slug}-{n}"[:80]

    trial_days = getattr(settings, "DEFAULT_TRIAL_DAYS", 14)
    from app.models.billing import Plan

    basic = await session.scalar(select(Plan).where(Plan.code == "basic"))
    shop = Shop(
        id=uuid4(),
        name=data.shop_name.strip(),
        slug=slug,
        status=ShopStatus.trial,
        trial_ends_at=datetime.now(UTC) + timedelta(days=trial_days),
        billing_email=email,
        phone=data.phone,
        plan_id=basic.id if basic else None,
    )
    owner = User(
        id=uuid4(),
        shop_id=shop.id,
        name=data.owner_name.strip(),
        email=email,
        password_hash=hash_password(data.password),
        role=UserRole.admin,
        is_active=True,
    )
    session.add(shop)
    session.add(owner)
    await session.commit()

    token = create_access_token(
        user_id=owner.id,
        shop_id=shop.id,
        role=owner.role.value,
    )
    return TokenResponse(access_token=token)


async def login_user(session: AsyncSession, data: LoginRequest) -> TokenResponse:
    user = await session.scalar(
        select(User)
        .options(selectinload(User.shop))
        .where(User.email == data.email.lower())
    )
    if user is None or not verify_password(data.password, user.password_hash):
        raise UnauthorizedError("ইমেইল বা পাসওয়ার্ড ভুল।")
    if not user.is_active:
        raise UnauthorizedError("ইমেইল বা পাসওয়ার্ড ভুল।")
    if user.shop is None:
        raise UnauthorizedError("Shop not found")
    if user.shop.status == ShopStatus.suspended:
        raise ForbiddenError("Shop is suspended")

    token = create_access_token(
        user_id=user.id,
        shop_id=user.shop_id,
        role=user.role.value,
    )
    return TokenResponse(access_token=token)


async def invite_staff(
    session: AsyncSession,
    actor: User,
    data: InviteStaffRequest,
) -> InviteResponse:
    if data.role == UserRole.admin:
        raise ForbiddenError("Cannot invite another admin via invite")
    email = data.email.lower()
    existing = await session.scalar(select(User).where(User.email == email))
    if existing:
        raise ConflictError("Email already registered")

    token = secrets.token_urlsafe(24)[:48]
    invite = StaffInvite(
        shop_id=actor.shop_id,
        email=email,
        role=data.role.value,
        token=token,
        invited_by=actor.id,
        expires_at=datetime.now(UTC) + timedelta(days=7),
        name=data.name.strip() if data.name else None,
    )
    session.add(invite)
    await session.flush()
    invite_url = f"{settings.FRONTEND_URL.rstrip('/')}/accept-invite?token={invite.token}"
    try:
        from app.integrations.notify.email import send_email

        await send_email(
            session,
            actor.shop_id,
            to_email=email,
            subject="You're invited to Dokan Assistant",
            body=(
                f"You were invited as {invite.role}.\n\n"
                f"Accept invite: {invite_url}\n\n"
                f"This link expires at {invite.expires_at.isoformat()}."
            ),
            meta={"kind": "staff_invite", "token": invite.token},
        )
    except Exception:  # noqa: BLE001
        pass
    await session.commit()
    await session.refresh(invite)
    return InviteResponse(
        email=invite.email,
        role=UserRole(invite.role),
        token=invite.token,
        expires_at=invite.expires_at,
        invite_url_hint=f"/accept-invite?token={invite.token}",
    )


async def accept_invite(session: AsyncSession, data: AcceptInviteRequest) -> TokenResponse:
    invite = await session.scalar(
        select(StaffInvite).where(StaffInvite.token == data.token)
    )
    if invite is None or invite.accepted_at is not None:
        raise NotFoundError("Invite not found")
    if invite.expires_at < datetime.now(UTC):
        raise ForbiddenError("Invite expired")

    existing = await session.scalar(select(User).where(User.email == invite.email))
    if existing:
        raise ConflictError("Email already registered")

    user = User(
        shop_id=invite.shop_id,
        name=data.name.strip(),
        email=invite.email,
        password_hash=hash_password(data.password),
        role=UserRole(invite.role),
        is_active=True,
    )
    invite.accepted_at = datetime.now(UTC)
    session.add(user)
    await session.commit()
    await session.refresh(user)

    token = create_access_token(
        user_id=user.id,
        shop_id=user.shop_id,
        role=user.role.value,
    )
    return TokenResponse(access_token=token)


async def me_response(user: User) -> UserResponse:
    return _user_response(user)
