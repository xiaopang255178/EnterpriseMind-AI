from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_current_user, get_user_permission_codes, get_user_role_codes
from app.core.responses import ok
from app.core.security import create_access_token, create_refresh_token, decode_token, hash_password, verify_password
from app.db.seed import ensure_org_roles
from app.db.session import get_db
from app.models import Organization, User, UserRole
from app.schemas.auth import LoginRequest, RefreshRequest, RegisterRequest, TokenPair
from app.services.platform_settings import get_platform_settings
from app.services.registration import consume_invite_code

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
                "is_platform_admin": user.is_platform_admin,
                "roles": get_user_role_codes(db, user.id),
            },
        }
    )


@router.get("/registration-policy")
def registration_policy(db: Session = Depends(get_db)) -> dict:
    """公开：当前注册策略（供注册页渲染开放 / 邀请码 / 关闭）。"""
    return ok({"mode": get_platform_settings(db)["register_mode"]})


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="邮箱已被注册")

    platform = get_platform_settings(db)
    mode = platform["register_mode"]
    if mode == "closed":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="当前未开放注册")
    invite = None
    if mode == "invite":
        invite = consume_invite_code(db, body.invite_code)
        if invite is None:
            raise HTTPException(status_code=400, detail="邀请码无效或已用尽")

    quota_qa = int(platform["default_quota_qa"]) + (invite.bonus_qa if invite is not None else 0)
    quota_docs = int(platform["default_quota_docs"])
    org = Organization(
        name=(body.org_name or f"{body.name.strip()} 的组织").strip(),
        slug=f"org-{uuid4().hex[:10]}",
        status="active",
        quota_qa_total=quota_qa,
        quota_docs_total=quota_docs,
    )
    db.add(org)
    db.flush()
    roles = ensure_org_roles(db, org.id)
    username = email.split("@")[0][:64]
    if db.scalar(select(User).where(User.username == username)) is not None:
        username = f"{username}-{uuid4().hex[:4]}"
    user = User(
        org_id=org.id,
        username=username,
        email=email,
        password_hash=hash_password(body.password),
        display_name=body.name.strip(),
        status="active",
    )
    db.add(user)
    db.flush()
    db.add(UserRole(user_id=user.id, role_id=roles["owner"].id))
    db.commit()
    db.refresh(user)
    return ok(
        {
            "token": _token_pair(user.id),
            "user": {
                "id": user.id,
                "org_id": user.org_id,
                "email": user.email,
                "display_name": user.display_name,
                "is_platform_admin": False,
                "roles": ["owner"],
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
            "is_platform_admin": user.is_platform_admin,
            "roles": get_user_role_codes(db, user.id),
            "permissions": get_user_permission_codes(db, user.id),
        }
    )


@router.post("/logout")
def logout(user: User = Depends(get_current_user)) -> dict:
    return ok(None, "已退出登录")