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
