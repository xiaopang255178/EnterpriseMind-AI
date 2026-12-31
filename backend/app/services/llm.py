"""统一 LLM Provider：OpenAI 兼容在线 API + Ollama 本地模型。

- 统一配置结构：ModelConfig（provider_type / base_url / api_key / model_name / timeout）
- 密钥脱敏存储，接口只返回是否已配置与尾号
- 处理超时与错误，返回统一结果
- 模型选择：组织内 is_default 且 enabled 的配置
"""
import time

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import EmbeddingConfig, ModelConfig

settings = get_settings()
MASKED = "****"


def mask_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 4:
        return MASKED
    return "****" + key[-4:]


def get_default_model(db: Session, org_id: int) -> ModelConfig | None:
    return db.scalar(
        select(ModelConfig)
        .where(ModelConfig.org_id == org_id, ModelConfig.is_default.is_(True), ModelConfig.enabled.is_(True))
        .order_by(ModelConfig.id.desc())
    )


def get_platform_default_model(db: Session) -> ModelConfig | None:
    """平台级默认对话模型（平台 Key 池，scope='platform'）。"""
    return db.scalar(
        select(ModelConfig)
        .where(ModelConfig.scope == "platform", ModelConfig.is_default.is_(True), ModelConfig.enabled.is_(True))
        .order_by(ModelConfig.id.desc())
    )


def resolve_chat_model(db: Session, org_id: int) -> tuple[ModelConfig | None, str | None]:
    """模型解析：组织自配默认优先，否则回退平台默认 Key；都没有返回 (None, None)。"""
    model = get_default_model(db, org_id)
    if model is not None:
        return model, "org"
    platform_model = get_platform_default_model(db)
    if platform_model is not None:
        return platform_model, "platform"
    return None, None


def get_default_embedding(db: Session, org_id: int) -> EmbeddingConfig | None:
    return db.scalar(
        select(EmbeddingConfig)
        .where(EmbeddingConfig.org_id == org_id, EmbeddingConfig.is_active.is_(True))
        .order_by(EmbeddingConfig.id.desc())
    )


def get_platform_embedding(db: Session) -> EmbeddingConfig | None:
    """平台级启用的 Embedding（平台 Key 池，scope='platform'）。"""
    return db.scalar(
        select(EmbeddingConfig)
        .where(EmbeddingConfig.scope == "platform", EmbeddingConfig.is_active.is_(True))
        .order_by(EmbeddingConfig.id.desc())
    )


def resolve_embedding(db: Session, org_id: int) -> tuple[EmbeddingConfig | None, str | None]:
    """Embedding 解析：组织启用优先，否则回退平台启用项；都没有返回 (None, None)。"""
    cfg = get_default_embedding(db, org_id)
    if cfg is not None:
        return cfg, "org"
    platform_cfg = get_platform_embedding(db)
    if platform_cfg is not None:
        return platform_cfg, "platform"
    return None, None


def _endpoint(base_url: str, provider_type: str) -> str:
    base = base_url.rstrip("/")
    if provider_type == "ollama":
        return base + "/api/chat"
    return base + "/chat/completions"


def chat_completion(model: ModelConfig, messages: list[dict], timeout: int | None = None) -> dict:
    """调用 LLM，返回 {answer, latency_ms, prompt_tokens, completion_tokens}。

    Ollama 使用原生 /api/chat；在线 API 使用 OpenAI 兼容 /chat/completions。
    """
    timeout = timeout or model.timeout_seconds
    headers = {"Content-Type": "application/json"}
    api_key = model.api_key_encrypted or ""
    if model.provider_type != "ollama" and api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    if model.provider_type == "ollama":
        payload = {
            "model": model.model_name,
            "messages": messages,
            "stream": False,
        }
    else:
        payload = {
            "model": model.model_name,
            "messages": messages,
            "temperature": 0.2,
        }

    started = time.time()
    try:
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(_endpoint(model.base_url, model.provider_type), headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
    except httpx.TimeoutException as exc:
        raise RuntimeError(f"模型调用超时（{timeout}s）") from exc
    except httpx.HTTPStatusError as exc:
        raise RuntimeError(f"模型返回错误 {exc.response.status_code}") from exc
    except httpx.HTTPError as exc:
        raise RuntimeError(f"模型调用失败: {exc}") from exc

    if model.provider_type == "ollama":
        answer = data.get("message", {}).get("content", "")
        tokens = data.get("eval_count", 0)
    else:
        choices = data.get("choices") or []
        answer = choices[0].get("message", {}).get("content", "") if choices else ""
        usage = data.get("usage") or {}
        tokens = usage.get("total_tokens", 0)

    return {
        "answer": answer,
        "latency_ms": int((time.time() - started) * 1000),
        "prompt_tokens": 0,
        "completion_tokens": tokens,
    }


def test_model(model: ModelConfig) -> dict:
    """连通性测试：发起一次最小对话。"""
    try:
        result = chat_completion(model, [{"role": "user", "content": "ping"}], timeout=min(model.timeout_seconds, 15))
        return {"ok": True, "latency_ms": result["latency_ms"], "message": "连接成功"}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "latency_ms": 0, "message": str(exc)[:200]}
