import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.seed import ensure_org_roles
from app.db.session import get_db
from app.models import Organization, User
from app.schemas.org import OrgCreate, OrgOut, OrgUpdate

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.strip().lower()).strip("-")
    return slug or "org"


def _org_dict(org: Organization) -> dict:
    return OrgOut.model_validate(org).model_dump()


@router.get("")
def list_orgs(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    orgs = db.scalars(select(Organization).order_by(Organization.id)).all()
    return ok([_org_dict(o) for o in orgs])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_org(body: OrgCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    slug = (body.slug or _slugify(body.name)).strip().lower()
    if db.scalar(select(Organization).where(Organization.slug == slug)) is not None:
        raise HTTPException(status_code=409, detail="组织标识 slug 已存在")
    org = Organization(name=body.name.strip(), slug=slug, status="active")
    db.add(org)
    db.flush()
    ensure_org_roles(db, org.id)
    db.commit()
    db.refresh(org)
    return ok(_org_dict(org))


@router.get("/{org_id}")
def get_org(org_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="组织不存在")
    return ok(_org_dict(org))


@router.patch("/{org_id}")
def update_org(org_id: int, body: OrgUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="组织不存在")
    if body.name is not None:
        org.name = body.name.strip()
    if body.status is not None:
        org.status = body.status
    db.commit()
    db.refresh(org)
    return ok(_org_dict(org))


@router.delete("/{org_id}")
def delete_org(org_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="组织不存在")
    if org.id == user.org_id:
        raise HTTPException(status_code=400, detail="不能删除当前用户所在的组织")
    db.delete(org)
    db.commit()
    return ok(None, "已删除")