import time
import uuid

from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core import supabase_client
from app.core.cache import cache
from app.core.config import settings
from app.core.exceptions import ConflictError, UnauthorizedError
from app.models.enums import NotificationEventType, UserRole
from app.repositories import user_repository
from app.services import notification_service


async def register(db: Session, *, email: str, password: str, full_name: str | None, role: UserRole) -> dict:
    if user_repository.get_by_email(db, email):
        raise ConflictError("A user with this email is already registered.")

    supabase_result = await supabase_client.sign_up(
        email=email, password=password, user_metadata={"role": role.value, "full_name": full_name}
    )

    supabase_user = supabase_result.get("user") or supabase_result
    user_id = uuid.UUID(supabase_user["id"])

    local_user = user_repository.create(db, user_id=user_id, email=email, role=role, full_name=full_name)

    
    session = supabase_result.get("session")
    if session is None and "access_token" in supabase_result:
        session = {
            "access_token": supabase_result["access_token"],
            "refresh_token": supabase_result["refresh_token"],
            "expires_in": supabase_result.get("expires_in", 3600),
        }

    notification_service.emit(
        NotificationEventType.USER_REGISTERED,
        local_user.id,
        {"full_name": local_user.full_name or local_user.email},
        idempotency_key=notification_service.build_idempotency_key(
            NotificationEventType.USER_REGISTERED, local_user.id
        ),
    )

    return {"local_user": local_user, "session": session}


async def login(db: Session, *, email: str, password: str) -> dict:
    session = await supabase_client.sign_in_with_password(email, password)
    local_user = user_repository.get_by_email(db, email)
    if local_user is None:
        raise UnauthorizedError("Account exists in the auth provider but not in the application database.")

    
    notification_service.emit(
        NotificationEventType.LOGIN_DETECTED,
        local_user.id,
        {"full_name": local_user.full_name or local_user.email},
        idempotency_key=notification_service.build_idempotency_key(
            NotificationEventType.LOGIN_DETECTED,
            local_user.id,
            session.get("session_id") or session.get("access_token", "")[-32:],
        ),
    )

    return {"local_user": local_user, "session": session}


async def refresh(refresh_token: str) -> dict:
    return await supabase_client.refresh_session(refresh_token)


def _revoked_key(access_token: str) -> str:
    return f"revoked_token:{access_token}"


def is_token_revoked(access_token: str) -> bool:
    return cache.exists(_revoked_key(access_token))


async def logout(access_token: str) -> None:
    await supabase_client.sign_out(access_token)
    now = time.time()
    fallback_exp = now + settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    try:
        claims = jwt.get_unverified_claims(access_token)
        exp = float(claims.get("exp", fallback_exp))
    except (JWTError, TypeError, ValueError):
        exp = fallback_exp

    ttl = int(exp - now)
    if ttl > 0:
        cache.set(_revoked_key(access_token), "1", ttl_seconds=ttl)
