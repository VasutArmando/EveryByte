"""Password hashing, JWT helpers and the reusable auth dependencies."""
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from app.core.config import settings
from database.models import Role, User
from database.security import verify_password as _verify_legacy_scrypt
from database.session import get_db

# ---------------------------------------------------------------- passwords
_hasher = PasswordHash.recommended()  # Argon2id
# Used to burn the same CPU time when an email doesn't exist (prevents user enumeration by timing).
DUMMY_HASH = _hasher.hash("not-a-real-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(plain: str, stored: str) -> tuple[bool, str | None]:
    """Returns (is_valid, new_hash_or_None). A new hash is returned when the stored one
    should be upgraded: either Argon2 params changed, or it's a legacy scrypt hash
    created by the database seed script."""
    if stored.startswith("$argon2"):
        return _hasher.verify_and_update(plain, stored)
    try:
        ok = _verify_legacy_scrypt(plain, stored)
    except ValueError:
        return False, None
    return ok, (_hasher.hash(plain) if ok else None)


# --------------------------------------------------------------------- JWT
def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role.value,   # convenience for the frontend; the DB role stays authoritative
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Raises jwt.PyJWTError on a bad signature, wrong format or expiry."""
    return jwt.decode(
        token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM],
        options={"require": ["exp", "sub"]},
    )


# ------------------------------------------------------------ dependencies
# HTTPBearer (not OAuth2 password flow) so Swagger's "Authorize" button accepts a pasted
# token, which fits our JSON login endpoint.
bearer_scheme = HTTPBearer(auto_error=False, description="Paste the access_token from /auth/login")


def _unauthorized(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail, headers={"WWW-Authenticate": "Bearer"})


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise _unauthorized()
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise _unauthorized("Invalid or expired token")
    user = db.get(User, user_id)  # primary-key lookup; role/is_active always come from the DB
    if user is None or not user.is_active:
        raise _unauthorized("Invalid or expired token")
    return user


def get_current_admin(user: User = Depends(get_current_user)) -> User:
    if user.role is not Role.ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin privileges required")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Like get_current_user, but returns None for anonymous visitors instead of a 401."""
    if credentials is None:
        return None
    try:
        return get_current_user(credentials, db)
    except HTTPException:
        return None
