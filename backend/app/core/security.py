import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from jose import jwt, JWTError
from passlib.context import CryptContext
from app.core.config import settings

# Argon2 is the primary hasher; bcrypt is supported for backward compatibility
pwd_context = CryptContext(
    schemes=["argon2", "bcrypt"],
    deprecated="auto",
)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password or not plain_password:
        return False
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


hash_password = get_password_hash


def create_access_token(
    user_id_or_claims: Any = None,
    email: Optional[str] = None,
    roles: Optional[List[str]] = None,
    active_role: Optional[str] = None,
    user_metadata: Optional[Dict[str, Any]] = None,
    expires_delta: Optional[timedelta] = None,
    **kwargs: Any,
) -> str:
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    if isinstance(user_id_or_claims, dict):
        claims = dict(user_id_or_claims)
        claims.setdefault("iat", int(now.timestamp()))
        claims.setdefault("exp", int(expire.timestamp()))
        claims.setdefault("aud", "authenticated")
        claims.setdefault("role", "authenticated")
        return jwt.encode(claims, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)

    primary_role = active_role or (roles[0] if roles else "student")

    claims = {
        "sub": str(user_id_or_claims),
        "email": email,
        "aud": "authenticated",
        "role": "authenticated",
        "active_role": primary_role,
        "roles": roles or [],
        "app_metadata": {
            "provider": "email",
            "providers": ["email"],
            "roles": roles or [],
            "role": primary_role,
        },
        "user_metadata": user_metadata or {},
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(claims, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(
    user_id_or_claims: Any = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    if isinstance(user_id_or_claims, dict):
        claims = dict(user_id_or_claims)
        claims["type"] = "refresh"
        claims.setdefault("iat", int(now.timestamp()))
        claims.setdefault("exp", int(expire.timestamp()))
        return jwt.encode(claims, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)

    claims = {
        "sub": str(user_id_or_claims),
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(claims, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)



def decode_token(token: str) -> Dict[str, Any]:
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
            options={"verify_aud": False},
        )
        return payload
    except JWTError as e:
        raise ValueError(f"Invalid token: {e}")
