from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.session import get_db
from app.models import Permission, Role, RolePermission, User, UserRole
from app.schemas.role import PermissionOut, RoleCreate, RoleOut, RoleUpdate

router = APIRouter(tags=["roles"])


def _role_dict(db: Session, role: Role) -> dict:
    data = RoleOut.model_validate(role).model_dump()
    codes = db.scalars(
        select(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .where(RolePermission.role_id == role.id)
        .order_by(Permission.id)
    ).all()
    data["permissions"] = list(codes)
    return data


def _set_permissions(db: Session, role: Role, codes: list[str]) -> None:
    perms = {p.code: p for p in db.scalars(select(Permission)).all()}
    unknown = [c for c in codes if c not in perms]
    if unknown:
        raise HTTPException(status_code=400, detail=f"未知权限: {', '.join(unknown)}")
    for rp in db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all():
        db.delete(rp)
    db.flush()
    for code in dict.fromkeys(codes):
        db.add(RolePermission(role_id=role.id, permission_id=perms[code].id))


@router.get("/permissions")
def list_permissions(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    perms = db.scalars(select(Permission).order_by(Permission.id)).all()
    return ok([PermissionOut.model_validate(p).model_dump() for p in perms])


@router.get("/roles")
def list_roles(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    roles = db.scalars(select(Role).where(Role.org_id == user.org_id).order_by(Role.id)).all()
    return ok([_role_dict(db, r) for r in roles])


@router.post("/roles", status_code=status.HTTP_201_CREATED)
def create_role(body: RoleCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    code = body.code.strip().lower()
    if db.scalar(select(Role).where(Role.org_id == user.org_id, Role.code == code)) is not None:
        raise HTTPException(status_code=409, detail="角色标识已存在")
    role = Role(org_id=user.org_id, code=code, name=body.name.strip(), description=body.description, is_system=False)
    db.add(role)
    db.flush()
    _set_permissions(db, role, body.permission_codes)
    db.commit()
    db.refresh(role)
    return ok(_role_dict(db, role))


@router.get("/roles/{role_id}")
def get_role(role_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    role = db.get(Role, role_id)
    if role is None or role.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="角色不存在")
    return ok(_role_dict(db, role))


@router.patch("/roles/{role_id}")
def update_role(role_id: int, body: RoleUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    role = db.get(Role, role_id)
    if role is None or role.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="角色不存在")
    if body.name is not None:
        role.name = body.name.strip()
    if body.description is not None:
        role.description = body.description
    if body.permission_codes is not None:
        _set_permissions(db, role, body.permission_codes)
    db.commit()
    db.refresh(role)
    return ok(_role_dict(db, role))


@router.delete("/roles/{role_id}")
def delete_role(role_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    role = db.get(Role, role_id)
    if role is None or role.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="角色不存在")
    if role.is_system:
        raise HTTPException(status_code=400, detail="内置角色不可删除")
    for rp in db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all():
        db.delete(rp)
    for ur in db.scalars(select(UserRole).where(UserRole.role_id == role.id)).all():
        db.delete(ur)
    db.flush()
    db.delete(role)
    db.commit()
    return ok(None, "已删除")