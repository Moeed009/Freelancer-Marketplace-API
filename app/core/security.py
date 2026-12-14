import threading
import time
from datetime import datetime, timezone

import httpx
from jose import JWTError, jwt

from app.core.config import settings
from app.core.exceptions import UnauthorizedError

ALLOWED_JWT_ALGORITHMS = ("ES256", "RS256")
_JWKS_TTL_SECONDS = 3600

_jwks_lock = threading.Lock()
_jwks_cache: dict | None = None
_jwks_cached_at: float = 0.0


class DecodedToken:
    def __init__(self, payload: dict):
        self.payload = payload
        self.sub: str = payload["sub"]
        self.email: str | None = payload.get("email")
        self.exp: int = payload["exp"]


def _get_jwks(force_refresh: bool = False) -> dict:
    global _jwks_cache, _jwks_cached_at
    now = time.monotonic()
    with _jwks_lock:
        if not force_refresh and _jwks_cache is not None and (now - _jwks_cached_at) < _JWKS_TTL_SECONDS:
            return _jwks_cache

        url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        try:
            response = httpx.get(url, timeout=10.0)
            response.raise_for_status()
            _jwks_cache = response.json()
            _jwks_cached_at = now
        except (httpx.HTTPError, ValueError) as exc:
            raise UnauthorizedError("Unable to fetch signing keys.") from exc
        return _jwks_cache


def decode_supabase_access_token(token: str) -> DecodedToken:
    try:
        unverified_header = jwt.get_unverified_header(token)
        alg = unverified_header.get("alg")
        if alg not in ALLOWED_JWT_ALGORITHMS:
            raise UnauthorizedError("Unsupported token signing algorithm.")

        kid = unverified_header.get("kid")

        jwks = _get_jwks()
        keys = jwks.get("keys", [])
        key = next((k for k in keys if k.get("kid") == kid), None)
        if key is None:
            jwks = _get_jwks(force_refresh=True)
            keys = jwks.get("keys", [])
            key = next((k for k in keys if k.get("kid") == kid), None)
        if key is None:
            raise UnauthorizedError("Unable to find matching signing key.")

        payload = jwt.decode(
            token,
            key,
            algorithms=list(ALLOWED_JWT_ALGORITHMS),
            audience="authenticated",
        )
    except JWTError as exc:
        raise UnauthorizedError("Invalid or expired access token.") from exc

    exp = payload.get("exp")
    if exp is None or datetime.fromtimestamp(exp, tz=timezone.utc) < datetime.now(timezone.utc):
        raise UnauthorizedError("Access token has expired.")

    if "sub" not in payload:
        raise UnauthorizedError("Malformed access token.")

    return DecodedToken(payload)