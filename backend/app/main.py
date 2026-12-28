from datetime import datetime, timezone

from fastapi import FastAPI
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