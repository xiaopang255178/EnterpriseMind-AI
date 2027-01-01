from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_user_permission_codes, get_user_role_codes
from app.core.responses import ok
from app.core.security import hash_password
from app.db.session import get_db
from app.models import Organization, Role, User, UserRole
from app.schemas.user import UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])

DEFAULT_ROLE = "member"


def _user_dict(db: Session, user: User) -> dict:
    data = UserOut.model_validate(user).model_dump()
    data["roles"] = get_user_role_codes(db, user.id)
    return data


def _can_manage_members(db: Session, user: User) -> bool:
    """组织所有者 / 管理员（或拥有 user:manage 权限的自定义角色）可以添加与管理成员。"""
    roles = get_user_role_codes(db, user.id)
    if "owner" in roles or "admin" in roles:
        return True
    return "user:manage" in get_user_permission_codes(db, user.id)


def _org_role_codes(db: Session, org_id: int) -> list[str]:
    return list(db.scalars(select(Role.code).where(Role.org_id == org_id)).all())


def _assign_role(db: Session, user: User, role_code: str) -> None:
    role = db.scalar(select(Role).where(Role.org_id == user.org_id, Role.code == role_code))
    if role is None:
        raise HTTPException(status_code=400, detail=f"角色不存在: {role_code}")
    exists = db.scalar(select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id))
    if exists is None:
        db.add(UserRole(user_id=user.id, role_id=role.id))


def _check_role_assignable(db: Session, actor: User, role_code: str | None) -> str:
    """校验可授予的角色：角色必须在当前组织内存在；只有组织所有者可以授予 owner。"""
    code = (role_code or DEFAULT_ROLE).strip().lower() or DEFAULT_ROLE
    if code not in _org_role_codes(db, actor.org_id):
        raise HTTPException(status_code=400, detail=f"角色不存在: {role_code}")
    if code == "owner" and "owner" not in get_user_role_codes(db, actor.id):
        raise HTTPException(status_code=403, detail="只有组织所有者可以授予所有者角色")
    return code


@router.get("")
def list_users(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    users = db.scalars(select(User).where(User.org_id == user.org_id).order_by(User.id)).all()
    return ok([_user_dict(db, u) for u in users])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    if not _can_manage_members(db, user):
        raise HTTPException(status_code=403, detail="只有组织所有者或管理员可以添加成员")
    org = db.get(Organization, user.org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="组织不存在")
    if org.status != "active":
        raise HTTPException(status_code=403, detail="组织已停用，无法添加成员")
    if not org.allow_member_add:
        raise HTTPException(status_code=403, detail="该组织未开放添加成员，请联系平台管理员在管理后台开启")
    role_code = _check_role_assignable(db, user, body.role_code)

    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="邮箱已被使用")
    username = (body.username or email.split("@")[0]).strip()[:64]
    if db.scalar(select(User).where(User.username == username)) is not None:
        username = f"{username[:59]}-{uuid4().hex[:4]}"

    new_user = User(
        org_id=user.org_id,
        username=username,
        email=email,
        password_hash=hash_password(body.password),
        display_name=(body.display_name or username).strip(),
        status="active",
    )
    db.add(new_user)
    db.flush()
    _assign_role(db, new_user, role_code)
    db.commit()
    db.refresh(new_user)
    return ok(_user_dict(db, new_user))


@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    target = db.get(User, user_id)
    if target is None or target.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="用户不存在")
    return ok(_user_dict(db, target))


@router.patch("/{user_id}")
def update_user(user_id: int, body: UserUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    target = db.get(User, user_id)
    if target is None or target.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="用户不存在")
    is_self = target.id == user.id
    caller_roles = get_user_role_codes(db, user.id)
    caller_is_owner = "owner" in caller_roles
    if not is_self and not _can_manage_members(db, user):
        raise HTTPException(status_code=403, detail="只有组织所有者或管理员可以修改其他成员")
    if is_self and (body.role_code is not None or body.status is not None):
        raise HTTPException(status_code=400, detail="不能修改自己的角色或状态")
    if not is_self and "owner" in get_user_role_codes(db, target.id) and not caller_is_owner:
        raise HTTPException(status_code=403, detail="只有组织所有者可以修改所有者账号")

    if body.role_code is not None:
        code = _check_role_assignable(db, user, body.role_code)
        for ur in db.scalars(select(UserRole).where(UserRole.user_id == target.id)).all():
            db.delete(ur)
        db.flush()
        _assign_role(db, target, code)
    if body.display_name is not None:
        target.display_name = body.display_name
    if body.password is not None:
        target.password_hash = hash_password(body.password)
    if body.status is not None:
        target.status = body.status
    db.commit()
    db.refresh(target)
    return ok(_user_dict(db, target))


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    target = db.get(User, user_id)
    if target is None or target.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="用户不存在")
    if target.id == user.id:
        raise HTTPException(status_code=400, detail="不能删除自己")
    if not _can_manage_members(db, user):
        raise HTTPException(status_code=403, detail="只有组织所有者或管理员可以移除成员")
    if "owner" in get_user_role_codes(db, target.id) and "owner" not in get_user_role_codes(db, user.id):
        raise HTTPException(status_code=403, detail="只有组织所有者可以移除所有者账号")
    for ur in db.scalars(select(UserRole).where(UserRole.user_id == target.id)).all():
        db.delete(ur)
    db.flush()
    db.delete(target)
    db.commit()
    return ok(None, "已删除")
