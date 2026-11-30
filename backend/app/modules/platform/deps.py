from typing import Annotated

from fastapi import Depends

from app.core.config import settings
from app.core.errors import ForbiddenError
from app.models.user import User
from app.modules.auth.deps import get_current_user


def _admin_emails() -> set[str]:
    return {e.strip().lower() for e in settings.PLATFORM_ADMIN_EMAILS.split(",") if e.strip()}


async def require_platform_admin(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    allowed = _admin_emails()
    if not allowed or user.email.lower() not in allowed:
        raise ForbiddenError("Platform admin only")
    return user
