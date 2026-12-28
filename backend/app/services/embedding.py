"""Embedding provider：优先 OpenAI 兼容 API，未配置时使用本地确定性向量（保证离线/测试可运行）。"""
import hashlib
import math
import re

import httpx

from app.core.config import get_settings

settings = get_settings()
EMBED_DIM = 1536


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[\w\u4e00-\u9fff]+", text.lower())


def _local_embedding(text: str) -> list[float]:
    """确定性哈希向量：同一文本稳定映射到同一点，用于无 API 环境。"""
    tokens = _tokenize(text)
    vec = [0.0] * EMBED_DIM
    for token in tokens:
        h = hashlib.sha256(token.encode("utf-8")).digest()
        idx = int.from_bytes(h[:4], "big") % EMBED_DIM
        sign = 1.0 if h[4] % 2 == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def _api_embedding(text: str) -> list[float]:
    base = settings.minio_endpoint  # placeholder; replaced below
    base = getattr(settings, "embedding_base_url", "") or ""
    api_key = getattr(settings, "embedding_api_key", "") or ""
    model = getattr(settings, "embedding_model", "") or "text-embedding-3-small"
    if not base:
        raise RuntimeError("embedding API 未配置")
    url = base.rstrip("/") + "/embeddings"
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    payload = {"model": model, "input": text}
    with httpx.Client(timeout=30) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    vec = data["data"][0]["embedding"]
    if len(vec) != EMBED_DIM:
        raise RuntimeError(f"embedding 维度 {len(vec)} 与配置 {EMBED_DIM} 不一致")
    return vec


def embed_text(text: str) -> list[float]:
    base = getattr(settings, "embedding_base_url", "") or ""
    if not base:
        return _local_embedding(text)
    try:
        return _api_embedding(text)
    except Exception:
        return _local_embedding(text)
