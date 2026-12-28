import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="EnterpriseMind AI — 企业级 RAG 知识库与智能问答平台后端服务",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _health_payload() -> dict:
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "status": "healthy",
            "service": settings.app_name,
            "version": settings.app_version,
            "environment": settings.environment,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }


@app.get("/", tags=["system"])
def root() -> dict:
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "name": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
            "health": f"{settings.api_v1_prefix}/health",
        },
    }


@app.get("/health", tags=["system"])
def health_alias() -> dict:
    return _health_payload()


@app.get(f"{settings.api_v1_prefix}/health", tags=["system"])
def health() -> dict:
    return _health_payload()


_RELEASE_SETTING = settings.release_file or str(
    Path(__file__).resolve().parents[2] / "release" / "release.json"
)
RELEASE_FILE = Path(_RELEASE_SETTING)


def _load_release(platform: str) -> dict | None:
    if not RELEASE_FILE.exists():
        return None
    try:
        releases = json.loads(RELEASE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    item = releases.get(platform)
    if not isinstance(item, dict):
        return None
    return {
        "platform": platform,
        "version": item.get("version"),
        "version_code": item.get("version_code", 0),
        "download_url": item.get("download_url"),
        "notes": item.get("notes", ""),
        "published_at": item.get("published_at"),
    }


@app.get(f"{settings.api_v1_prefix}/updates/latest", tags=["system"])
def latest_update(platform: str = Query(..., pattern="^(android|windows)$")) -> dict:
    item = _load_release(platform)
    if item is None:
        return {"code": 404, "message": "未发布可用版本", "data": None}
    return {"code": 0, "message": "ok", "data": item}