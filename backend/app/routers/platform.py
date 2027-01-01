# -*- coding: utf-8 -*-
"""平台控制台 API（仅平台管理员）：总览、组织管理、平台模型 Key 池、邀请码、注册策略。"""
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.deps import require_platform_admin
from app.core.responses import ok
from app.db.session import get_db
from app.models import (
    Conversation,
    Document,
    EmbeddingConfig,
    InviteCode,
    ModelConfig,
    Organization,
    User,
)
from app.schemas.models import (
    EmbeddingConfigCreate,
    EmbeddingConfigUpdate,
    ModelConfigCreate,
    ModelConfigUpdate,
)
from app.services.audit import write_audit_log
from app.services.embedding import test_embedding
from app.services.llm import (
    get_platform_default_model,
    get_platform_embedding,
    test_model,
)
from app.services.platform_settings import get_platform_settings, update_platform_settings

router = APIRouter(prefix="/platform", tags=["platform"])

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _audit(db: Session, admin: User, action: str, target_type: str, target_id: str | int, detail: dict | None = None) -> None:
    d = {"platform": True}
    if detail:
        d.update(detail)
    write_audit_log(
        db,
        org_id=admin.org_id,
        user_id=admin.id,
        module="platform",
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        detail=d,
    )


def _model_out(m: ModelConfig) -> dict:
    return {
        "id": m.id,
        "scope": m.scope,
        "name": m.name,
        "provider_type": m.provider_type,
        "base_url": m.base_url,
        "has_api_key": bool(m.api_key_encrypted),
        "api_key_masked": ("****" + m.api_key_encrypted[-4:]) if m.api_key_encrypted else "",
        "model_name": m.model_name,
        "timeout_seconds": m.timeout_seconds,
        "is_default": m.is_default,
        "enabled": m.enabled,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


def _embedding_out(e: EmbeddingConfig) -> dict:
    return {
        "id": e.id,
        "scope": e.scope,
        "name": e.name,
        "provider_type": e.provider_type,
        "base_url": e.base_url,
        "has_api_key": bool(e.api_key_encrypted),
        "api_key_masked": ("****" + e.api_key_encrypted[-4:]) if e.api_key_encrypted else "",
        "model_name": e.model_name,
        "dimension": e.dimension,
        "is_active": e.is_active,
        "created_at": e.created_at.isoformat() if e.created_at else None,
    }


def _invite_out(i: InviteCode) -> dict:
    now = datetime.now(timezone.utc)
    exp = i.expires_at
    if exp is not None and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    expired = bool(exp is not None and exp <= now)
    return {
        "id": i.id,
        "code": i.code,
        "note": i.note,
        "max_uses": i.max_uses,
        "used_count": i.used_count,
        "bonus_qa": i.bonus_qa,
        "expires_at": i.expires_at.isoformat() if i.expires_at else None,
        "enabled": i.enabled,
        "expired": expired,
        "exhausted": i.used_count >= i.max_uses,
        "created_at": i.created_at.isoformat() if i.created_at else None,
    }


# ── 总览 ──
@router.get("/overview")
def platform_overview(db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    st = get_platform_settings(db)
    return ok(
        {
            "organizations": db.scalar(select(func.count()).select_from(Organization)) or 0,
            "users": db.scalar(select(func.count()).select_from(User)) or 0,
            "documents": db.scalar(select(func.count()).select_from(Document).where(Document.deleted_at.is_(None))) or 0,
            "conversations": db.scalar(select(func.count()).select_from(Conversation)) or 0,
            "platform_models": db.scalar(
                select(func.count()).select_from(ModelConfig).where(ModelConfig.scope == "platform")
            )
            or 0,
            "platform_embeddings": db.scalar(
                select(func.count()).select_from(EmbeddingConfig).where(EmbeddingConfig.scope == "platform")
            )
            or 0,
            "platform_model_ready": get_platform_default_model(db) is not None,
            "platform_embedding_ready": get_platform_embedding(db) is not None,
            "register_mode": st["register_mode"],
            "default_quota_qa": st["default_quota_qa"],
            "default_quota_docs": st["default_quota_docs"],
        }
    )


# ── 组织 ──
@router.get("/organizations")
def platform_organizations(
    query: str = "",
    page: int = 1,
    page_size: int = 20,
    db: Session = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> dict:
    page = max(1, page)
    page_size = max(1, min(page_size, 100))
    stmt = select(Organization)
    q = query.strip()
    if q:
        like = f"%{q}%"
        stmt = stmt.where(Organization.name.ilike(like) | Organization.slug.ilike(like))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    orgs = db.scalars(stmt.order_by(Organization.id).offset((page - 1) * page_size).limit(page_size)).all()
    ids = [o.id for o in orgs]

    users_map: dict[int, int] = {}
    docs_map: dict[int, int] = {}
    conv_map: dict[int, int] = {}
    own_model: set[int] = set()
    own_embed: set[int] = set()
    if ids:
        for oid, cnt in db.execute(select(User.org_id, func.count()).where(User.org_id.in_(ids)).group_by(User.org_id)).all():
            users_map[oid] = cnt
        for oid, cnt in db.execute(
            select(Document.org_id, func.count()).where(Document.org_id.in_(ids), Document.deleted_at.is_(None)).group_by(Document.org_id)
        ).all():
            docs_map[oid] = cnt
        for oid, cnt in db.execute(
            select(Conversation.org_id, func.count()).where(Conversation.org_id.in_(ids)).group_by(Conversation.org_id)
        ).all():
            conv_map[oid] = cnt
        own_model = set(
            db.scalars(
                select(ModelConfig.org_id).where(
                    ModelConfig.org_id.in_(ids), ModelConfig.is_default.is_(True), ModelConfig.enabled.is_(True)
                )
            ).all()
        )
        own_embed = set(
            db.scalars(
                select(EmbeddingConfig.org_id).where(EmbeddingConfig.org_id.in_(ids), EmbeddingConfig.is_active.is_(True))
            ).all()
        )
    items = [
        {
            "id": o.id,
            "name": o.name,
            "slug": o.slug,
            "status": o.status,
            "created_at": o.created_at.isoformat() if o.created_at else None,
            "users": users_map.get(o.id, 0),
            "documents": docs_map.get(o.id, 0),
            "conversations": conv_map.get(o.id, 0),
            "quota_qa_total": o.quota_qa_total,
            "quota_docs_total": o.quota_docs_total,
            "allow_member_add": o.allow_member_add,
            "has_own_model": o.id in own_model,
            "has_own_embedding": o.id in own_embed,
        }
        for o in orgs
    ]
    return ok({"items": items, "total": total, "page": page, "page_size": page_size})


class OrgUpdate(BaseModel):
    status: str | None = Field(default=None, pattern="^(active|suspended)$")
    quota_qa_total: int | None = Field(default=None, ge=0, le=1000000)
    quota_docs_total: int | None = Field(default=None, ge=0, le=100000)
    allow_member_add: bool | None = None


@router.patch("/organizations/{org_id}")
def platform_update_org(
    org_id: int,
    body: OrgUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> dict:
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="组织不存在")
    if body.status is not None:
        org.status = body.status
    if body.quota_qa_total is not None:
        org.quota_qa_total = body.quota_qa_total
    if body.quota_docs_total is not None:
        org.quota_docs_total = body.quota_docs_total
    if body.allow_member_add is not None:
        org.allow_member_add = body.allow_member_add
    _audit(
        db,
        admin,
        "platform_org_update",
        "organization",
        org.id,
        {
            "status": org.status,
            "quota_qa_total": org.quota_qa_total,
            "quota_docs_total": org.quota_docs_total,
            "allow_member_add": org.allow_member_add,
        },
    )
    db.commit()
    return ok(
        {
            "id": org.id,
            "name": org.name,
            "status": org.status,
            "quota_qa_total": org.quota_qa_total,
            "quota_docs_total": org.quota_docs_total,
            "allow_member_add": org.allow_member_add,
        }
    )


# ── 平台模型 Key 池 ──
def _get_platform_model(db: Session, model_id: int) -> ModelConfig:
    m = db.get(ModelConfig, model_id)
    if m is None or m.scope != "platform":
        raise HTTPException(status_code=404, detail="平台模型配置不存在")
    return m


@router.get("/models")
def platform_models(db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    rows = db.scalars(select(ModelConfig).where(ModelConfig.scope == "platform").order_by(ModelConfig.id)).all()
    return ok([_model_out(m) for m in rows])


@router.post("/models", status_code=status.HTTP_201_CREATED)
def platform_create_model(
    body: ModelConfigCreate, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)
) -> dict:
    make_default = body.is_default or get_platform_default_model(db) is None
    if make_default:
        db.execute(update(ModelConfig).where(ModelConfig.scope == "platform").values(is_default=False))
    m = ModelConfig(
        org_id=None,
        scope="platform",
        name=body.name.strip(),
        provider_type=body.provider_type,
        base_url=body.base_url,
        api_key_encrypted=body.api_key,
        model_name=body.model_name,
        timeout_seconds=body.timeout_seconds,
        is_default=make_default,
        enabled=True,
        created_by=admin.id,
    )
    db.add(m)
    db.flush()
    _audit(db, admin, "platform_model_create", "model_config", m.id, {"name": m.name, "model_name": m.model_name, "is_default": m.is_default})
    db.commit()
    db.refresh(m)
    return ok(_model_out(m))


@router.patch("/models/{model_id}")
def platform_update_model(
    model_id: int,
    body: ModelConfigUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> dict:
    m = _get_platform_model(db, model_id)
    for field in ("name", "provider_type", "base_url", "model_name", "timeout_seconds", "is_default", "enabled"):
        value = getattr(body, field, None)
        if value is not None:
            setattr(m, field, value)
    if body.api_key:
        m.api_key_encrypted = body.api_key
    if body.is_default:
        db.execute(update(ModelConfig).where(ModelConfig.scope == "platform", ModelConfig.id != model_id).values(is_default=False))
    if body.is_default is True and body.enabled is None:
        m.enabled = True
    _audit(db, admin, "platform_model_update", "model_config", m.id, {"name": m.name, "is_default": m.is_default, "enabled": m.enabled})
    db.commit()
    db.refresh(m)
    return ok(_model_out(m))


@router.delete("/models/{model_id}")
def platform_delete_model(model_id: int, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    m = _get_platform_model(db, model_id)
    _audit(db, admin, "platform_model_delete", "model_config", m.id, {"name": m.name})
    db.delete(m)
    db.commit()
    return ok(None, "已删除")


@router.post("/models/{model_id}/test")
def platform_test_model(model_id: int, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    return ok(test_model(_get_platform_model(db, model_id)))


# ── 平台 Embedding Key 池 ──
def _get_platform_embedding(db: Session, embedding_id: int) -> EmbeddingConfig:
    e = db.get(EmbeddingConfig, embedding_id)
    if e is None or e.scope != "platform":
        raise HTTPException(status_code=404, detail="平台 Embedding 配置不存在")
    return e


@router.get("/embeddings")
def platform_embeddings(db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    rows = db.scalars(select(EmbeddingConfig).where(EmbeddingConfig.scope == "platform").order_by(EmbeddingConfig.id)).all()
    return ok([_embedding_out(e) for e in rows])


@router.post("/embeddings", status_code=status.HTTP_201_CREATED)
def platform_create_embedding(
    body: EmbeddingConfigCreate, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)
) -> dict:
    make_active = body.is_active or get_platform_embedding(db) is None
    if make_active:
        db.execute(update(EmbeddingConfig).where(EmbeddingConfig.scope == "platform").values(is_active=False))
    e = EmbeddingConfig(
        org_id=None,
        scope="platform",
        name=body.name.strip(),
        provider_type=body.provider_type,
        base_url=body.base_url,
        api_key_encrypted=body.api_key,
        model_name=body.model_name,
        dimension=body.dimension,
        is_active=make_active,
        created_by=admin.id,
    )
    db.add(e)
    db.flush()
    _audit(db, admin, "platform_embedding_create", "embedding_config", e.id, {"name": e.name, "model_name": e.model_name})
    db.commit()
    db.refresh(e)
    return ok(_embedding_out(e))


@router.patch("/embeddings/{embedding_id}")
def platform_update_embedding(
    embedding_id: int,
    body: EmbeddingConfigUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> dict:
    e = _get_platform_embedding(db, embedding_id)
    for field in ("name", "provider_type", "base_url", "model_name", "dimension", "is_active"):
        value = getattr(body, field, None)
        if value is not None:
            setattr(e, field, value)
    if body.api_key:
        e.api_key_encrypted = body.api_key
    if body.is_active:
        db.execute(update(EmbeddingConfig).where(EmbeddingConfig.scope == "platform", EmbeddingConfig.id != embedding_id).values(is_active=False))
    _audit(db, admin, "platform_embedding_update", "embedding_config", e.id, {"name": e.name, "is_active": e.is_active})
    db.commit()
    db.refresh(e)
    return ok(_embedding_out(e))


@router.delete("/embeddings/{embedding_id}")
def platform_delete_embedding(embedding_id: int, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    e = _get_platform_embedding(db, embedding_id)
    _audit(db, admin, "platform_embedding_delete", "embedding_config", e.id, {"name": e.name})
    db.delete(e)
    db.commit()
    return ok(None, "已删除")


@router.post("/embeddings/{embedding_id}/test")
def platform_test_embedding(embedding_id: int, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    return ok(test_embedding(_get_platform_embedding(db, embedding_id)))


# ── 邀请码 ──
def _gen_code(length: int = 8) -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(length))


class InviteCreate(BaseModel):
    code: str = Field(default="", max_length=32)
    note: str = Field(default="", max_length=255)
    max_uses: int = Field(default=1, ge=1, le=100000)
    bonus_qa: int = Field(default=0, ge=0, le=100000)
    expires_at: datetime | None = None


class InviteUpdate(BaseModel):
    enabled: bool | None = None
    note: str | None = Field(default=None, max_length=255)


@router.get("/invite-codes")
def platform_invites(db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    rows = db.scalars(select(InviteCode).order_by(InviteCode.id.desc())).all()
    return ok([_invite_out(i) for i in rows])


@router.post("/invite-codes", status_code=status.HTTP_201_CREATED)
def platform_create_invite(
    body: InviteCreate, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)
) -> dict:
    code = body.code.strip().upper() or _gen_code()
    if len(code) < 4:
        raise HTTPException(status_code=400, detail="邀请码至少 4 位")
    if db.scalar(select(InviteCode).where(InviteCode.code == code)) is not None:
        raise HTTPException(status_code=409, detail="邀请码已存在，请更换")
    expires = body.expires_at
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    inv = InviteCode(
        code=code,
        note=body.note.strip(),
        max_uses=body.max_uses,
        used_count=0,
        bonus_qa=body.bonus_qa,
        expires_at=expires,
        enabled=True,
        created_by=admin.id,
    )
    db.add(inv)
    db.flush()
    _audit(db, admin, "platform_invite_create", "invite_code", inv.id, {"code": inv.code, "max_uses": inv.max_uses})
    db.commit()
    db.refresh(inv)
    return ok(_invite_out(inv))


@router.patch("/invite-codes/{invite_id}")
def platform_update_invite(
    invite_id: int, body: InviteUpdate, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)
) -> dict:
    inv = db.get(InviteCode, invite_id)
    if inv is None:
        raise HTTPException(status_code=404, detail="邀请码不存在")
    if body.enabled is not None:
        inv.enabled = body.enabled
    if body.note is not None:
        inv.note = body.note.strip()
    _audit(db, admin, "platform_invite_update", "invite_code", inv.id, {"code": inv.code, "enabled": inv.enabled})
    db.commit()
    db.refresh(inv)
    return ok(_invite_out(inv))


@router.delete("/invite-codes/{invite_id}")
def platform_delete_invite(invite_id: int, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    inv = db.get(InviteCode, invite_id)
    if inv is None:
        raise HTTPException(status_code=404, detail="邀请码不存在")
    _audit(db, admin, "platform_invite_delete", "invite_code", inv.id, {"code": inv.code})
    db.delete(inv)
    db.commit()
    return ok(None, "已删除")


# ── 注册策略 / 默认额度 ──
class PlatformSettingsIn(BaseModel):
    register_mode: str | None = Field(default=None, pattern="^(open|invite|closed)$")
    default_quota_qa: int | None = Field(default=None, ge=0, le=1000000)
    default_quota_docs: int | None = Field(default=None, ge=0, le=100000)


@router.get("/settings")
def platform_settings_get(db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)) -> dict:
    return ok(get_platform_settings(db))


@router.put("/settings")
def platform_settings_put(
    body: PlatformSettingsIn, db: Session = Depends(get_db), admin: User = Depends(require_platform_admin)
) -> dict:
    data = update_platform_settings(db, body.model_dump())
    _audit(db, admin, "platform_settings_update", "platform_settings", "general", data)
    db.commit()
    return ok(data)