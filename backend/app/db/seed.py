"""Idempotent seed: permissions, default org, built-in roles, admin user."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Organization, Permission, Role, RolePermission, User, UserRole
from app.services.platform_settings import ensure_platform_settings

PERMISSIONS: list[tuple[str, str, str]] = [
    ("org:read", "查看组织信息", "org"),
    ("org:manage", "管理组织", "org"),
    ("user:read", "查看成员", "user"),
    ("user:manage", "管理成员", "user"),
    ("role:read", "查看角色", "role"),
    ("role:manage", "管理角色与权限", "role"),
    ("kb:read", "查看知识库", "kb"),
    ("kb:manage", "管理知识库", "kb"),
    ("doc:read", "查看文档", "doc"),
    ("doc:manage", "管理文档", "doc"),
    ("qa:ask", "发起问答", "qa"),
    ("model:read", "查看模型配置", "model"),
    ("model:manage", "管理模型配置", "model"),
    ("audit:read", "查看审计日志", "audit"),
    ("analytics:read", "查看数据分析", "analytics"),
    ("system:manage", "系统设置管理", "system"),
]

ROLE_PERMISSIONS: dict[str, list[str]] = {
    "owner": [code for code, _, _ in PERMISSIONS],
    "admin": [c for c, _, _ in PERMISSIONS if c != "system:manage"],
    "member": ["kb:read", "kb:manage", "doc:read", "doc:manage", "qa:ask", "model:read"],
    "viewer": ["kb:read", "doc:read", "qa:ask", "model:read"],
}

ROLE_NAMES = {"owner": "所有者", "admin": "管理员", "member": "成员", "viewer": "只读成员"}

DEFAULT_ORG = {"name": "EnterpriseMind Demo Org", "slug": "demo"}
DEFAULT_ADMIN = {
    "email": "admin@enterprisemind.ai",
    "password": "Admin@123",
    "display_name": "系统管理员",
    "username": "admin",
}


def ensure_permissions(db: Session) -> dict[str, Permission]:
    out: dict[str, Permission] = {}
    existing = {p.code: p for p in db.scalars(select(Permission)).all()}
    for code, name, module in PERMISSIONS:
        perm = existing.get(code)
        if perm is None:
            perm = Permission(code=code, name=name, module=module, description="")
            db.add(perm)
            db.flush()
            existing[code] = perm
        out[code] = perm
    return out


def ensure_org_roles(db: Session, org_id: int, permissions: dict[str, Permission] | None = None) -> dict[str, Role]:
    perms = permissions or ensure_permissions(db)
    existing = {r.code: r for r in db.scalars(select(Role).where(Role.org_id == org_id)).all()}
    roles: dict[str, Role] = {}
    for code, codes in ROLE_PERMISSIONS.items():
        role = existing.get(code)
        if role is None:
            role = Role(org_id=org_id, code=code, name=ROLE_NAMES[code], description="", is_system=True)
            db.add(role)
            db.flush()
        have = set(db.scalars(select(RolePermission.permission_id).where(RolePermission.role_id == role.id)).all())
        for perm_code in codes:
            pid = perms[perm_code].id
            if pid not in have:
                db.add(RolePermission(role_id=role.id, permission_id=pid))
        roles[code] = role
    return roles


def seed_default(db: Session) -> None:
    perms = ensure_permissions(db)

    org = db.scalar(select(Organization).where(Organization.slug == DEFAULT_ORG["slug"]))
    if org is None:
        org = Organization(name=DEFAULT_ORG["name"], slug=DEFAULT_ORG["slug"], status="active")
        db.add(org)
        db.flush()

    roles = ensure_org_roles(db, org.id, perms)

    admin = db.scalar(select(User).where(User.email == DEFAULT_ADMIN["email"]))
    if admin is None:
        admin = User(
            org_id=org.id,
            username=DEFAULT_ADMIN["username"],
            email=DEFAULT_ADMIN["email"],
            password_hash=hash_password(DEFAULT_ADMIN["password"]),
            display_name=DEFAULT_ADMIN["display_name"],
            status="active",
            is_platform_admin=True,
        )
        db.add(admin)
        db.flush()
    elif not admin.is_platform_admin:
        admin.is_platform_admin = True

    has_role = db.scalar(select(UserRole).where(UserRole.user_id == admin.id, UserRole.role_id == roles["owner"].id))
    if has_role is None:
        db.add(UserRole(user_id=admin.id, role_id=roles["owner"].id))

    ensure_platform_settings(db)
    db.commit()


def main() -> None:
    db = SessionLocal()
    try:
        seed_default(db)
        print("seed ok: permissions / demo org / roles / admin@enterprisemind.ai")
    finally:
        db.close()


if __name__ == "__main__":
    main()