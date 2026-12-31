import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, FastAPI, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import get_settings
from app.core.security import decode_token
from app.routers import (
    analytics,
    audit,
    auth,
    documents,
    knowledge_bases,
    models,
    organizations,
    platform,
    qa,
    roles,
    settings_api,
    users,
)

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


@app.middleware("http")
async def audit_middleware(request: Request, call_next):
    """记录写操作审计日志（POST/PUT/PATCH/DELETE，排除登录本身）。"""
    response = await call_next(request)
    method = request.method.upper()
    path = request.url.path
    if method in ("POST", "PUT", "PATCH", "DELETE") and path.startswith(settings.api_v1_prefix) and not path.endswith("/auth/login"):
        try:
            auth_header = request.headers.get("authorization", "")
            token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
            payload = decode_token(token, "access") if token else None
            user_id = int(payload["sub"]) if payload and "sub" in payload else None
            org_id = None
            if user_id:
                from app.db.session import SessionLocal
                from app.models import User as UserModel

                db = SessionLocal()
                try:
                    u = db.get(UserModel, user_id)
                    if u is not None:
                        org_id = u.org_id
                finally:
                    db.close()
            if org_id is not None:
                from app.db.session import SessionLocal as _SL
                from app.models import AuditLog
                from datetime import datetime, timezone

                _db = _SL()
                try:
                    _db.add(
                        AuditLog(
                            org_id=org_id,
                            user_id=user_id,
                            module=path.split("/")[3] if len(path.split("/")) > 3 else "system",
                            action=f"{method.lower()}_{path}",
                            target_type="request",
                            target_id="",
                            detail={"path": path, "status": response.status_code},
                        )
                    )
                    _db.commit()
                finally:
                    _db.close()
        except Exception:  # noqa: BLE001
            pass
    return response


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.status_code, "message": str(exc.detail), "data": None},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"code": 422, "message": "请求参数校验失败", "data": jsonable_encoder(exc.errors())},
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


api_router = APIRouter(prefix=settings.api_v1_prefix)
api_router.include_router(auth.router)
api_router.include_router(organizations.router)
api_router.include_router(users.router)
api_router.include_router(roles.router)
api_router.include_router(knowledge_bases.router)
api_router.include_router(documents.router)
api_router.include_router(qa.router)
api_router.include_router(models.router)
api_router.include_router(audit.router)
api_router.include_router(analytics.router)
api_router.include_router(settings_api.router)
api_router.include_router(platform.router)
app.include_router(api_router)