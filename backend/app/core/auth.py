from functools import lru_cache
import jwt
from jwt import InvalidTokenError, PyJWKClient
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.core.config import Settings, get_settings

bearer_scheme = HTTPBearer(auto_error=False)


class AuthenticatedUser(BaseModel):
    """Verified reader or editorial staff identity extracted from a Supabase JWT."""

    id: str
    email: str | None = None
    role: str = "authenticated"
    app_role: str = "reader"


@lru_cache(maxsize=8)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url)


def decode_supabase_jwt(token: str, settings: Settings) -> AuthenticatedUser:
    """Validate a Supabase Auth JWT using HS256 secret or project JWKS."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg")

        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise credentials_exception
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience=settings.supabase_jwt_audience,
                options={"require": ["exp", "sub"]},
            )
        elif alg in {"RS256", "ES256"}:
            if not settings.supabase_url:
                raise credentials_exception
            jwks_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=settings.supabase_jwt_audience,
                options={"require": ["exp", "sub"]},
            )
        else:
            raise credentials_exception
    except InvalidTokenError as exc:
        raise credentials_exception from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise credentials_exception from exc

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise credentials_exception

    app_metadata = payload.get("app_metadata")
    app_role = "reader"
    if isinstance(app_metadata, dict) and isinstance(app_metadata.get("role"), str):
        app_role = app_metadata["role"]

    email = payload.get("email")
    return AuthenticatedUser(
        id=sub,
        email=email if isinstance(email, str) else None,
        role=str(payload.get("role", "authenticated")),
        app_role=app_role,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """Require a valid Bearer JWT and return the authenticated user."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return decode_supabase_jwt(credentials.credentials, settings)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser | None:
    """Return authenticated user if Bearer token is provided; allow anonymous reads."""
    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication scheme",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return decode_supabase_jwt(credentials.credentials, settings)


def require_editorial_role(
    user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Enforce editor or admin role for privileged editorial/admin endpoints."""
    if user.app_role not in {"editor", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Editorial or admin privileges required",
        )
    return user
