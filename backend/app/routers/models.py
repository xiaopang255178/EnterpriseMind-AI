from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.session import get_db
from app.models import EmbeddingConfig, ModelConfig, User
from app.schemas.models import (
    EmbeddingConfigCreate,
    EmbeddingConfigOut,
    EmbeddingConfigUpdate,
    ModelConfigCreate,
    ModelConfigOut,
    ModelConfigUpdate,
)
from app.services.llm import mask_key, test_model

router = APIRouter(prefix="/models", tags=["models"])


def _model_out(m: ModelConfig) -> dict:
    return {
        "id": m.id,
        "org_id": m.org_id,
        "name": m.name,
        "provider_type": m.provider_type,
        "base_url": m.base_url,
        "has_api_key": bool(m.api_key_encrypted),
        "model_name": m.model_name,
        "timeout_seconds": m.timeout_seconds,
        "is_default": m.is_default,
        "enabled": m.enabled,
        "created_at": m.created_at,
    }


def _embedding_out(e: EmbeddingConfig) -> dict:
    return {
        "id": e.id,
        "org_id": e.org_id,
        "name": e.name,
        "provider_type": e.provider_type,
        "base_url": e.base_url,
        "has_api_key": bool(e.api_key_encrypted),
        "model_name": e.model_name,
        "dimension": e.dimension,
        "is_active": e.is_active,
        "created_at": e.created_at,
    }


def _get_owned_model(db: Session, model_id: int, user: User) -> ModelConfig:
    m = db.get(ModelConfig, model_id)
    if m is None or m.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="模型配置不存在")
    return m


@router.get("/configs")
def list_models(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    rows = db.scalars(
        select(ModelConfig).where(ModelConfig.org_id == user.org_id).order_by(ModelConfig.id)
    ).all()
    return ok([_model_out(m) for m in rows])


@router.post("/configs", status_code=status.HTTP_201_CREATED)
def create_model(body: ModelConfigCreate, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)) -> dict:
    m = ModelConfig(
        org_id=user.org_id,
        name=body.name.strip(),
        provider_type=body.provider_type,
        base_url=body.base_url,
        api_key_encrypted=body.api_key,
        model_name=body.model_name,
        timeout_seconds=body.timeout_seconds,
        is_default=body.is_default,
        enabled=body.enabled,
        created_by=user.id,
    )
    if body.is_default:
        db.execute(ModelConfig.__table__.update().where(ModelConfig.org_id == user.org_id).values(is_default=False))
    db.add(m)
    db.commit()
    db.refresh(m)
    return ok(_model_out(m))


@router.get("/configs/{model_id}")
def get_model(model_id: int, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)) -> dict:
    return ok(_model_out(_get_owned_model(db, model_id, user)))


@router.patch("/configs/{model_id}")
def update_model(model_id: int, body: ModelConfigUpdate, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)) -> dict:
    m = _get_owned_model(db, model_id, user)
    for field in ("name", "provider_type", "base_url", "api_key_encrypted", "model_name", "timeout_seconds", "is_default", "enabled"):
        value = getattr(body, field, None)
        if value is not None:
            setattr(m, field, value)
    if body.is_default:
        db.execute(ModelConfig.__table__.update().where(ModelConfig.org_id == user.org_id, ModelConfig.id != model_id).values(is_default=False))
    db.commit()
    db.refresh(m)
    return ok(_model_out(m))


@router.delete("/configs/{model_id}")
def delete_model(model_id: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)) -> dict:
    m = _get_owned_model(db, model_id, user)
    db.delete(m)
    db.commit()
    return ok(None, "已删除")


@router.post("/configs/{model_id}/test")
def test_model_endpoint(model_id: int, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)) -> dict:
    m = _get_owned_model(db, model_id, user)
    return ok(test_model(m))


@router.get("/embedding-configs")
def list_embeddings(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    rows = db.scalars(
        select(EmbeddingConfig).where(EmbeddingConfig.org_id == user.org_id).order_by(EmbeddingConfig.id)
    ).all()
    return ok([_embedding_out(e) for e in rows])


@router.post("/embedding-configs", status_code=status.HTTP_201_CREATED)
def create_embedding(body: EmbeddingConfigCreate, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)) -> dict:
    e = EmbeddingConfig(
        org_id=user.org_id,
        name=body.name.strip(),
        provider_type=body.provider_type,
        base_url=body.base_url,
        api_key_encrypted=body.api_key,
        model_name=body.model_name,
        dimension=body.dimension,
        is_active=body.is_active,
    )
    if body.is_active:
        db.execute(EmbeddingConfig.__table__.update().where(EmbeddingConfig.org_id == user.org_id).values(is_active=False))
    db.add(e)
    db.commit()
    db.refresh(e)
    return ok(_embedding_out(e))


@router.patch("/embedding-configs/{embedding_id}")
def update_embedding(embedding_id: int, body: EmbeddingConfigUpdate, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)) -> dict:
    e = db.get(EmbeddingConfig, embedding_id)
    if e is None or e.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="Embedding 配置不存在")
    for field in ("name", "provider_type", "base_url", "api_key_encrypted", "model_name", "dimension", "is_active"):
        value = getattr(body, field, None)
        if value is not None:
            setattr(e, field, value)
    if body.is_active:
        db.execute(EmbeddingConfig.__table__.update().where(EmbeddingConfig.org_id == user.org_id, EmbeddingConfig.id != embedding_id).values(is_active=False))
    db.commit()
    db.refresh(e)
    return ok(_embedding_out(e))


@router.delete("/embedding-configs/{embedding_id}")
def delete_embedding(embedding_id: int, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)) -> dict:
    e = db.get(EmbeddingConfig, embedding_id)
    if e is None or e.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="Embedding 配置不存在")
    db.delete(e)
    db.commit()
    return ok(None, "已删除")
