from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app

client = TestClient(app)
settings = get_settings()


def test_root() -> None:
    resp = client.get("/")
    assert resp.status_code == 200
    body = resp.json()
    assert body["code"] == 0
    assert body["data"]["name"] == "EnterpriseMind AI"


def test_health() -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["code"] == 0
    data = body["data"]
    assert data["status"] == "healthy"
    assert data["service"] == "EnterpriseMind AI"
    assert data["version"] == settings.app_version
    assert "timestamp" in data


def test_health_alias() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "healthy"


def test_latest_update_android() -> None:
    resp = client.get("/api/v1/updates/latest", params={"platform": "android"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["code"] == 0
    data = body["data"]
    assert data["platform"] == "android"
    assert data["version"] == settings.app_version
    assert data["download_url"].startswith("http")


def test_latest_update_invalid_platform() -> None:
    resp = client.get("/api/v1/updates/latest", params={"platform": "ios"})
    assert resp.status_code == 422