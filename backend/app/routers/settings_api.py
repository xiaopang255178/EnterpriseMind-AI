from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.session import get_db
from app.models import EmbeddingConfig, ModelConfig, User
from app.services.embedding import EMBED_DIM, test_embedding
from app.services.llm import get_platform_default_model, get_platform_embedding, test_model

router = APIRouter(prefix="/settings", tags=["settings"])


class ApiConfigIn(BaseModel):
    base_url: str = Field(default="", max_length=512)
    api_key: str = Field(default="", max_length=512)
    model_name: str = Field(default="", max_length=120)
    timeout_seconds: int = Field(default=60, ge=1, le=600)
    embedding_base_url: str = Field(default="", max_length=512)
    embedding_api_key: str = Field(default="", max_length=512)
    embedding_model: str = Field(default="", max_length=120)
    embedding_dimension: int = Field(default=EMBED_DIM, ge=1)


def _default_model(db: Session, org_id: int) -> ModelConfig | None:
    return db.scalar(
        select(ModelConfig)
        .where(ModelConfig.org_id == org_id, ModelConfig.is_default.is_(True), ModelConfig.enabled.is_(True))
        .order_by(ModelConfig.id.desc())
    )


def _active_embedding(db: Session, org_id: int) -> EmbeddingConfig | None:
    return db.scalar(
        select(EmbeddingConfig)
        .where(EmbeddingConfig.org_id == org_id, EmbeddingConfig.is_active.is_(True))
        .order_by(EmbeddingConfig.id.desc())
    )


def _out(m: ModelConfig | None, e: EmbeddingConfig | None) -> dict:
    return {
        "base_url": m.base_url if m else "",
        "model_name": m.model_name if m else "",
        "timeout_seconds": m.timeout_seconds if m else 60,
        "has_api_key": bool(m and m.api_key_encrypted),
        "embedding_base_url": e.base_url if e else "",
        "embedding_model": e.model_name if e else "",
        "embedding_dimension": e.dimension if e else EMBED_DIM,
        "embedding_has_api_key": bool(e and e.api_key_encrypted),
    }


@router.get("/api")
def get_api_config(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    m = _default_model(db, user.org_id)
    e = _active_embedding(db, user.org_id)
    out = _out(m, e)
    pm = get_platform_default_model(db) if m is None else None
    pe = get_platform_embedding(db) if e is None else None
    out["platform_fallback"] = bool(pm is not None)
    out["platform_model"] = pm.model_name if pm is not None else ""
    out["platform_embedding_fallback"] = bool(pe is not None)
    return ok(out)


@router.put("/api")
def save_api_config(body: ApiConfigIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    base_url = body.base_url.strip()
    model_name = body.model_name.strip()
    if not base_url or not model_name:
        raise HTTPException(status_code=400, detail="请填写 API 地址与对话模型名")
    if body.embedding_dimension != EMBED_DIM:
        raise HTTPException(status_code=400, detail=f"当前向量列固定 {EMBED_DIM} 维，请使用 {EMBED_DIM} 维的 Embedding 模型")

    m = _default_model(db, user.org_id)
    if m is None:
        m = ModelConfig(
            org_id=user.org_id,
            name="默认 API",
            provider_type="openai_compatible",
            base_url=base_url,
            api_key_encrypted=body.api_key,
            model_name=model_name,
            timeout_seconds=body.timeout_seconds,
            is_default=True,
            enabled=True,
            created_by=user.id,
        )
        db.add(m)
        db.flush()
    else:
        m.base_url = base_url
        m.model_name = model_name
        m.timeout_seconds = body.timeout_seconds
        if body.api_key:
            m.api_key_encrypted = body.api_key

    eb = body.embedding_base_url.strip()
    em = body.embedding_model.strip()
    if eb and em:
        e = _active_embedding(db, user.org_id)
        if e is None:
            e = EmbeddingConfig(
                org_id=user.org_id,
                name="默认 Embedding",
                provider_type="openai_compatible",
                base_url=eb,
                api_key_encrypted=body.embedding_api_key,
                model_name=em,
                dimension=EMBED_DIM,
                is_active=True,
                created_by=user.id,
            )
            db.add(e)
        else:
            e.base_url = eb
            e.model_name = em
            e.dimension = EMBED_DIM
            if body.embedding_api_key:
                e.api_key_encrypted = body.embedding_api_key

    db.commit()
    return ok(_out(_default_model(db, user.org_id), _active_embedding(db, user.org_id)))


@router.post("/api/test")
def test_api_config(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    m = _default_model(db, user.org_id)
    e = _active_embedding(db, user.org_id)
    return ok(
        {
            "chat": test_model(m) if m is not None else {"ok": False, "latency_ms": 0, "message": "未配置对话模型"},
            "embedding": test_embedding(e) if e is not None else {"ok": False, "latency_ms": 0, "message": "未配置 Embedding 接口"},
        }
    )
