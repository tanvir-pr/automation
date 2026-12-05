
import re
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
)
from app.core.security import create_access_token, hash_password, verify_password
from app.models.enums import BusinessType, ShopStatus, UserRole
from app.models.shop import Shop, StaffInvite
from app.models.user import User
from app.models.business_type_request import BusinessTypeChangeRequest
from app.modules.auth.schemas import (
    AcceptInviteRequest,
    BusinessTypeChangeApplyRequest,
    BusinessTypeChangeRequestResponse,
    InviteResponse,
    InviteStaffRequest,
    LoginRequest,
    SignupShopRequest,
    TokenResponse,
    UpdateShopProfileRequest,
    UserResponse,
)
from app.modules.products.imaging import make_thumb_data_url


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

    trial_days = getattr(settings, "DEFAULT_TRIAL_DAYS", 30)
    from app.models.billing import Plan

    basic = await session.scalar(select(Plan).where(Plan.code == "basic"))
    access_until = datetime.now(UTC) + timedelta(days=trial_days)
    btype = data.business_type or BusinessType.grocery
    shop = Shop(
        id=uuid4(),
        name=data.shop_name.strip(),
        slug=slug,
        business_type=btype,
        status=ShopStatus.trial,
        trial_ends_at=access_until,
        access_ends_at=access_until,
        feature_pos=True,
        feature_ai_chat=True,
        feature_rag=True,
        feature_sms=True,
        feature_mobile=True,
        feature_storefront=btype == BusinessType.fcommerce,
        billing_email=email,
        phone=(data.phone or "").strip() or None,
        address=(data.address or "").strip() or None,
        division=(data.division or "").strip() or None,
        district=(data.district or "").strip() or None,
        upazila=(data.upazila or "").strip() or None,
        union_name=(data.union_name or "").strip() or None,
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


async def list_shop_staff(session: AsyncSession, shop_id: UUID) -> list[UserResponse]:
    rows = (
        await session.scalars(
            select(User)
            .options(selectinload(User.shop))
            .where(User.shop_id == shop_id, User.is_active.is_(True))
            .order_by(User.name)
        )
    ).all()
    return [_user_response(u) for u in rows]


async def apply_business_type_change(
    session: AsyncSession, user: User, data: BusinessTypeChangeApplyRequest
) -> BusinessTypeChangeRequestResponse:
    if user.role not in (UserRole.admin, UserRole.manager):
        raise ForbiddenError("Only admin/manager can apply for category change")
    shop = user.shop
    if shop is None:
        raise NotFoundError("Shop not found")
    if data.requested_type == shop.business_type:
        raise BusinessRuleError("Requested type is already your current category")
    pending = await session.scalar(
        select(BusinessTypeChangeRequest.id).where(
            BusinessTypeChangeRequest.shop_id == shop.id,
            BusinessTypeChangeRequest.status == "pending",
        )
    )
    if pending:
        raise ConflictError("You already have a pending category-change application")

    row = BusinessTypeChangeRequest(
        shop_id=shop.id,
        requested_by=user.id,
        current_type=shop.business_type,
        requested_type=data.requested_type,
        reason=data.reason.strip(),
        status="pending",
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return BusinessTypeChangeRequestResponse.model_validate(row)


async def list_my_business_type_requests(
    session: AsyncSession, user: User
) -> list[BusinessTypeChangeRequestResponse]:
    rows = (
        await session.scalars(
            select(BusinessTypeChangeRequest)
            .where(BusinessTypeChangeRequest.shop_id == user.shop_id)
            .order_by(BusinessTypeChangeRequest.created_at.desc())
            .limit(20)
        )
    ).all()
    return [BusinessTypeChangeRequestResponse.model_validate(r) for r in rows]


async def update_shop_profile(
    session: AsyncSession, user: User, data: UpdateShopProfileRequest
) -> UserResponse:
    if user.role not in (UserRole.admin, UserRole.manager):
        raise ForbiddenError("Only admin/manager can edit shop profile")
    shop = user.shop
    if shop is None:
        raise NotFoundError("Shop not found")
    if data.name is not None:
        shop.name = data.name.strip()
    if data.phone is not None:
        shop.phone = data.phone.strip() or None
    if data.address is not None:
        shop.address = data.address.strip() or None
    if data.division is not None:
        shop.division = data.division.strip() or None
    if data.district is not None:
        shop.district = data.district.strip() or None
    if data.upazila is not None:
        shop.upazila = data.upazila.strip() or None
    if data.union_name is not None:
        shop.union_name = data.union_name.strip() or None
    if data.clear_logo:
        shop.logo_url = None
    elif data.logo_url is not None and data.logo_url.strip():
        shop.logo_url = make_thumb_data_url(data.logo_url.strip(), max_chars=180_000)
    await session.commit()
    refreshed = await get_user_by_id(session, user.id)
    assert refreshed is not None
    return _user_response(refreshed)
