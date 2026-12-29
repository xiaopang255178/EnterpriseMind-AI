import io

import pytest

from app.core.config import get_settings


@pytest.fixture()
def local_storage(monkeypatch):
    monkeypatch.setattr(get_settings(), "storage_backend", "local")


def test_register_creates_org_and_owner(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={"name": "新用户", "email": "newuser@example.com", "password": "Passw0rd!"},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()["data"]
    assert data["token"]["access_token"]
    assert data["user"]["email"] == "newuser@example.com"
    assert "owner" in data["user"]["roles"]

    # 重复邮箱
    dup = client.post(
        "/api/v1/auth/register",
        json={"name": "新用户", "email": "newuser@example.com", "password": "Passw0rd!"},
    )
    assert dup.status_code == 409


def test_analytics_trend(client, admin_headers):
    resp = client.get("/api/v1/analytics/trend?days=7", headers=admin_headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert len(data["labels"]) == 7
    assert len(data["qa"]) == 7
    assert len(data["documents"]) == 7


def test_kb_counts(client, admin_headers, local_storage):
    kb = client.post("/api/v1/knowledge-bases", json={"name": "计数库"}, headers=admin_headers).json()["data"]
    assert kb["document_count"] == 0
    assert kb["member_count"] == 1

    client.post(
        f"/api/v1/documents/upload/{kb['id']}",
        files={"file": ("a.txt", io.BytesIO(b"hello world content"), "text/plain")},
        headers=admin_headers,
    )
    got = client.get(f"/api/v1/knowledge-bases/{kb['id']}", headers=admin_headers).json()["data"]
    assert got["document_count"] == 1


def test_ask_returns_ids(client, admin_headers, local_storage):
    kb = client.post("/api/v1/knowledge-bases", json={"name": "问答库"}, headers=admin_headers).json()["data"]
    client.post(
        f"/api/v1/documents/upload/{kb['id']}",
        files={"file": ("a.txt", io.BytesIO("企业知识库支持 RAG 问答。".encode("utf-8")), "text/plain")},
        headers=admin_headers,
    )
    resp = client.post(
        "/api/v1/qa/ask",
        json={"question": "知识库支持什么？", "kb_id": kb["id"]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["conversation_id"] > 0
    assert data["message_id"] > 0

    convs = client.get("/api/v1/qa/conversations", headers=admin_headers).json()["data"]
    assert any(c["id"] == data["conversation_id"] for c in convs)


def test_settings_api_flow(client, admin_headers):
    empty = client.get("/api/v1/settings/api", headers=admin_headers).json()["data"]
    assert empty["base_url"] == ""
    assert empty["has_api_key"] is False

    bad = client.put(
        "/api/v1/settings/api",
        json={"base_url": "", "model_name": "x"},
        headers=admin_headers,
    )
    assert bad.status_code == 400

    bad_dim = client.put(
        "/api/v1/settings/api",
        json={"base_url": "https://api.example.com/v1", "model_name": "m", "embedding_base_url": "https://api.example.com/v1", "embedding_model": "e", "embedding_dimension": 1024},
        headers=admin_headers,
    )
    assert bad_dim.status_code == 400

    saved = client.put(
        "/api/v1/settings/api",
        json={
            "base_url": "https://api.example.com/v1",
            "api_key": "sk-test-123456",
            "model_name": "deepseek-chat",
            "timeout_seconds": 45,
            "embedding_base_url": "https://api.example.com/v1",
            "embedding_api_key": "sk-emb-123456",
            "embedding_model": "text-embedding-3-small",
            "embedding_dimension": 1536,
        },
        headers=admin_headers,
    )
    assert saved.status_code == 200, saved.text
    data = saved.json()["data"]
    assert data["base_url"] == "https://api.example.com/v1"
    assert data["model_name"] == "deepseek-chat"
    assert data["timeout_seconds"] == 45
    assert data["has_api_key"] is True
    assert data["embedding_model"] == "text-embedding-3-small"
    assert data["embedding_has_api_key"] is True

    # 留空 api_key 表示不修改
    again = client.put(
        "/api/v1/settings/api",
        json={"base_url": "https://api.example.com/v1", "model_name": "deepseek-chat", "timeout_seconds": 60},
        headers=admin_headers,
    ).json()["data"]
    assert again["has_api_key"] is True
    assert again["embedding_has_api_key"] is True


def test_settings_api_test_endpoint(client, admin_headers):
    client.put(
        "/api/v1/settings/api",
        json={"base_url": "https://api.example.com/v1", "api_key": "sk-test", "model_name": "m", "timeout_seconds": 5},
        headers=admin_headers,
    )
    res = client.post("/api/v1/settings/api/test", headers=admin_headers)
    assert res.status_code == 200, res.text
    data = res.json()["data"]
    assert data["chat"]["ok"] is False
    assert "embedding" in data
