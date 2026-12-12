from fastapi import APIRouter, Depends

from app.core.auth import AuthenticatedUser, get_current_user, require_editorial_role

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=AuthenticatedUser)
def read_current_user(
    user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Return the authenticated Supabase user extracted from the Bearer token."""
    return user


@router.get("/editorial-check")
def editorial_role_check(
    user: AuthenticatedUser = Depends(require_editorial_role),
) -> dict[str, str | bool]:
    """Verify editor or admin role access."""
    return {"ok": True, "user_id": user.id, "app_role": user.app_role}
