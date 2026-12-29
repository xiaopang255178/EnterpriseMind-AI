"""Embedding provider：优先使用组织启用的 Embedding 配置（OpenAI 兼容 / Ollama），
未配置或调用失败时回退到本地确定性向量（保证离线/测试可运行）。
"""
import hashlib
import math
import re
import time

import httpx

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


def _api_embedding(text: str, base_url: str, api_key: str, model: str) -> list[float]:
    base = (base_url or "").rstrip("/")
    if not base:
        raise RuntimeError("Embedding API 未配置")
    url = base + "/embeddings"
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
        raise RuntimeError(f"embedding 维度 {len(vec)} 与当前向量列 {EMBED_DIM} 不一致")
    return vec


def embed_text(text: str, config=None) -> list[float]:
    """config 为 EmbeddingConfig 或 None。有 base_url 时调用 API，失败回退本地哈希向量。"""
    if config is not None and getattr(config, "base_url", ""):
        try:
            return _api_embedding(
                text,
                config.base_url,
                getattr(config, "api_key_encrypted", "") or "",
                getattr(config, "model_name", "") or "",
            )
        except Exception:  # noqa: BLE001
            return _local_embedding(text)
    return _local_embedding(text)


def test_embedding(config) -> dict:
    """连通性测试：发一条短文本请求 Embedding 接口。"""
    if config is None or not getattr(config, "base_url", ""):
        return {"ok": False, "latency_ms": 0, "message": "未配置 Embedding 地址"}
    started = time.time()
    try:
        _api_embedding(
            "ping",
            config.base_url,
            getattr(config, "api_key_encrypted", "") or "",
            getattr(config, "model_name", "") or "",
        )
        return {"ok": True, "latency_ms": int((time.time() - started) * 1000), "message": "连接成功"}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "latency_ms": 0, "message": str(exc)[:200]}
