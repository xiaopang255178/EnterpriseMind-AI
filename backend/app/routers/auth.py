from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_current_user, get_user_permission_codes, get_user_role_codes
from app.core.responses import ok
from app.core.security import create_access_token, create_refresh_token, decode_token, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas.auth import LoginRequest, RefreshRequest, TokenPair

router = APIRouter(prefix="/auth", tags=["auth"])


def _token_pair(user_id: int) -> dict:
    settings = get_settings()
    return TokenPair(
        access_token=create_access_token(user_id),
        refresh_token=create_refresh_token(user_id),
        expires_in=settings.access_token_expire_minutes * 60,
    ).model_dump()


@router.post("/login")
def login(body: LoginRequest, db: Session = Depends(get_db)) -> dict:
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="邮箱或密码不正确")
    if user.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="账户已被禁用")
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    return ok(
        {
            "token": _token_pair(user.id),
            "user": {
                "id": user.id,
                "org_id": user.org_id,
                "email": user.email,
                "display_name": user.display_name,
                "roles": get_user_role_codes(db, user.id),
            },
        }
    )


@router.post("/refresh")
def refresh(body: RefreshRequest, db: Session = Depends(get_db)) -> dict:
    payload = decode_token(body.refresh_token, "refresh")
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="刷新令牌无效或已过期")
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="刷新令牌无效或已过期")
    user = db.get(User, user_id)
    if user is None or user.status != "active":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="账户不存在或已被禁用")
    return ok(_token_pair(user.id))


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return ok(
        {
            "id": user.id,
            "org_id": user.org_id,
            "username": user.username,
            "email": user.email,
            "display_name": user.display_name,
            "status": user.status,
            "roles": get_user_role_codes(db, user.id),
            "permissions": get_user_permission_codes(db, user.id),
        }
    )


@router.post("/logout")
def logout(user: User = Depends(get_current_user)) -> dict:
    return ok(None, "已退出登录")