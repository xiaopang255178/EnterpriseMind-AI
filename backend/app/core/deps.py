from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.db.session import get_db
from app.models import KbMember, KnowledgeBase, Permission, Role, RolePermission, User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def _unauthorized(message: str = "未认证或登录已过期") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=message,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not token:
        raise _unauthorized()
    payload = decode_token(token, "access")
    if not payload or "sub" not in payload:
        raise _unauthorized()
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise _unauthorized()
    user = db.get(User, user_id)
    if user is None or user.status != "active":
        raise _unauthorized()
    return user


def get_user_role_codes(db: Session, user_id: int) -> list[str]:
    return list(
        db.scalars(
            select(Role.code)
            .join(UserRole, UserRole.role_id == Role.id)
            .where(UserRole.user_id == user_id)
            .order_by(Role.id)
        ).all()
    )


def get_user_permission_codes(db: Session, user_id: int) -> list[str]:
    rows = db.execute(
        select(Permission.id, Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .join(UserRole, UserRole.role_id == RolePermission.role_id)
        .where(UserRole.user_id == user_id)
        .distinct()
        .order_by(Permission.id)
    ).all()
    return [row.code for row in rows]


def require_permission(code: str):
    """FastAPI 依赖：校验当前用户是否拥有指定权限码。"""

    def _checker(
        request: Request,
        user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        codes = get_user_permission_codes(db, user.id)
        if code not in codes and "admin" not in get_user_role_codes(db, user.id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"缺少权限: {code}")
        request.state.required_permission = code
        return user

    return _checker


def require_platform_admin(user: User = Depends(get_current_user)) -> User:
    """FastAPI 依赖：校验当前用户是平台管理员（跨组织管理权限）。"""
    if not getattr(user, "is_platform_admin", False):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="需要平台管理员权限")
    return user


def ensure_kb_access(db: Session, user: User, kb_id: int, level: str = "viewer") -> KnowledgeBase:
    """知识库成员权限校验：组织 owner/admin 全量访问，其他用户需为 KB 成员且等级满足。"""
    from app.models import KnowledgeBase

    kb = db.get(KnowledgeBase, kb_id)
    if kb is None or kb.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="知识库不存在")

    roles = get_user_role_codes(db, user.id)
    if "owner" in roles or "admin" in roles:
        return kb

    member = db.scalar(select(KbMember).where(KbMember.kb_id == kb_id, KbMember.user_id == user.id))
    if member is None:
        raise HTTPException(status_code=403, detail="无权访问该知识库")
    order = {"viewer": 0, "editor": 1, "owner": 2}
    if order.get(member.access_level, 0) < order.get(level, 0):
        raise HTTPException(status_code=403, detail=f"需要 {level} 及以上权限")
    return kb