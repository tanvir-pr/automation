
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.modules.auth.deps import get_current_user, require_roles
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
from app.modules.auth import service

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post("/signup-shop", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def signup_shop(
    body: SignupShopRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    return await service.signup_shop(session, body)


@router.post("/invite", response_model=InviteResponse, status_code=status.HTTP_201_CREATED)
async def invite_staff(
    body: InviteStaffRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> InviteResponse:
    return await service.invite_staff(session, user, body)


@router.post("/accept-invite", response_model=TokenResponse)
async def accept_invite(
    body: AcceptInviteRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    return await service.accept_invite(session, body)


@router.post("/login", response_model=TokenResponse)
async def login(
    body: LoginRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    return await service.login_user(session, body)


@router.get("/me", response_model=UserResponse)
async def me(user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return await service.me_response(user)


@router.get("/staff", response_model=list[UserResponse])
async def list_shop_staff(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> list[UserResponse]:
    return await service.list_shop_staff(session, user.shop_id)


@router.post(
    "/business-type-change-requests",
    response_model=BusinessTypeChangeRequestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def apply_business_type_change(
    body: BusinessTypeChangeApplyRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> BusinessTypeChangeRequestResponse:
    return await service.apply_business_type_change(session, user, body)


@router.get(
    "/business-type-change-requests",
    response_model=list[BusinessTypeChangeRequestResponse],
)
async def list_my_business_type_requests(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> list[BusinessTypeChangeRequestResponse]:
    return await service.list_my_business_type_requests(session, user)


@router.patch("/shop-profile", response_model=UserResponse)
async def update_shop_profile(
    body: UpdateShopProfileRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User, Depends(require_roles(UserRole.admin, UserRole.manager))],
) -> UserResponse:
    return await service.update_shop_profile(session, user, body)
