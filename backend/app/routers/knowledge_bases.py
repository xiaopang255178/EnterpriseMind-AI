from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import ensure_kb_access, get_current_user, require_permission
from app.core.responses import ok
from app.db.session import get_db
from app.models import Document, KnowledgeBase, KbMember, User
from app.schemas.kb import KbCreate, KbMemberAdd, KbOut, KbUpdate

router = APIRouter(prefix="/knowledge-bases", tags=["knowledge-bases"])


def _kb_dict(db: Session, kb: KnowledgeBase) -> dict:
    data = KbOut.model_validate(kb).model_dump()
    data["document_count"] = db.scalar(
        select(func.count()).select_from(Document).where(Document.kb_id == kb.id, Document.deleted_at.is_(None))
    ) or 0
    data["member_count"] = db.scalar(
        select(func.count()).select_from(KbMember).where(KbMember.kb_id == kb.id)
    ) or 0
    return data


def _get_owned_kb(db: Session, kb_id: int, user: User) -> KnowledgeBase:
    kb = db.get(KnowledgeBase, kb_id)
    if kb is None or kb.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="知识库不存在")
    return kb


@router.get("")
def list_kbs(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    kbs = db.scalars(
        select(KnowledgeBase).where(KnowledgeBase.org_id == user.org_id).order_by(KnowledgeBase.id)
    ).all()
    return ok([_kb_dict(db, k) for k in kbs])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_kb(body: KbCreate, db: Session = Depends(get_db), user: User = Depends(require_permission("kb:manage"))) -> dict:
    kb = KnowledgeBase(
        org_id=user.org_id,
        name=body.name.strip(),
        description=body.description,
        category=body.category,
        tags=body.tags,
        status="active",
        created_by=user.id,
    )
    db.add(kb)
    db.flush()
    db.add(KbMember(kb_id=kb.id, user_id=user.id, access_level="owner", added_by=user.id))
    db.commit()
    db.refresh(kb)
    return ok(_kb_dict(db, kb))


@router.get("/{kb_id}")
def get_kb(kb_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return ok(_kb_dict(db, _get_owned_kb(db, kb_id, user)))


@router.patch("/{kb_id}")
def update_kb(kb_id: int, body: KbUpdate, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)) -> dict:
    kb = _get_owned_kb(db, kb_id, user)
    for field in ("name", "description", "category", "tags", "status"):
        value = getattr(body, field)
        if value is not None:
            setattr(kb, field, value)
    db.commit()
    db.refresh(kb)
    return ok(_kb_dict(db, kb))


@router.delete("/{kb_id}")
def delete_kb(kb_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    kb = _get_owned_kb(db, kb_id, user)
    db.delete(kb)
    db.commit()
    return ok(None, "已删除")


@router.post("/{kb_id}/archive")
def archive_kb(kb_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    kb = _get_owned_kb(db, kb_id, user)
    kb.status = "archived"
    db.commit()
    db.refresh(kb)
    return ok(_kb_dict(db, kb))


@router.get("/{kb_id}/members")
def list_members(kb_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    _get_owned_kb(db, kb_id, user)
    rows = db.execute(
        select(KbMember, User).join(User, User.id == KbMember.user_id).where(KbMember.kb_id == kb_id)
    ).all()
    data = [
        {
            "id": m.id,
            "user_id": m.user_id,
            "username": u.username,
            "display_name": u.display_name,
            "access_level": m.access_level,
            "created_at": m.created_at,
        }
        for m, u in rows
    ]
    return ok(data)


@router.post("/{kb_id}/members", status_code=status.HTTP_201_CREATED)
def add_member(kb_id: int, body: KbMemberAdd, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)) -> dict:
    _get_owned_kb(db, kb_id, user)
    target = db.get(User, body.user_id)
    if target is None or target.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="用户不存在")
    exists = db.scalar(select(KbMember).where(KbMember.kb_id == kb_id, KbMember.user_id == body.user_id))
    if exists is not None:
        exists.access_level = body.access_level
        db.commit()
        return ok({"id": exists.id, "access_level": exists.access_level})
    member = KbMember(kb_id=kb_id, user_id=body.user_id, access_level=body.access_level, added_by=user.id)
    db.add(member)
    db.commit()
    return ok({"id": member.id, "access_level": member.access_level})


@router.delete("/{kb_id}/members/{user_id}")
def remove_member(kb_id: int, user_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)) -> dict:
    member = db.scalar(select(KbMember).where(KbMember.kb_id == kb_id, KbMember.user_id == user_id))
    if member is None:
        raise HTTPException(status_code=404, detail="成员不存在")
    db.delete(member)
    db.commit()
    return ok(None, "已移除成员")
