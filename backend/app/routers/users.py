from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_user_role_codes
from app.core.responses import ok
from app.core.security import hash_password
from app.db.session import get_db
from app.models import Role, User, UserRole
from app.schemas.user import UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


def _user_dict(db: Session, user: User) -> dict:
    data = UserOut.model_validate(user).model_dump()
    data["roles"] = get_user_role_codes(db, user.id)
    return data


def _assign_role(db: Session, user: User, role_code: str) -> None:
    role = db.scalar(select(Role).where(Role.org_id == user.org_id, Role.code == role_code))
    if role is None:
        raise HTTPException(status_code=400, detail=f"角色不存在: {role_code}")
    exists = db.scalar(select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id))
    if exists is None:
        db.add(UserRole(user_id=user.id, role_id=role.id))


@router.get("")
def list_users(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    users = db.scalars(select(User).where(User.org_id == user.org_id).order_by(User.id)).all()
    return ok([_user_dict(db, u) for u in users])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="邮箱已被使用")
    username = (body.username or email.split("@")[0]).strip()[:64]
    if db.scalar(select(User).where(User.username == username)) is not None:
        raise HTTPException(status_code=409, detail="用户名已被使用")

    new_user = User(
        org_id=user.org_id,
        username=username,
        email=email,
        password_hash=hash_password(body.password),
        display_name=body.display_name or username,
        status="active",
    )
    db.add(new_user)
    db.flush()
    _assign_role(db, new_user, body.role_code or "member")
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
    if body.display_name is not None:
        target.display_name = body.display_name
    if body.password is not None:
        target.password_hash = hash_password(body.password)
    if body.status is not None:
        target.status = body.status
    if body.role_code is not None:
        for ur in db.scalars(select(UserRole).where(UserRole.user_id == target.id)).all():
            db.delete(ur)
        db.flush()
        _assign_role(db, target, body.role_code)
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
    for ur in db.scalars(select(UserRole).where(UserRole.user_id == target.id)).all():
        db.delete(ur)
    db.flush()
    db.delete(target)
    db.commit()
    return ok(None, "已删除")