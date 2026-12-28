import io

import pytest

from app.core.config import get_settings


@pytest.fixture()
def local_storage(monkeypatch):
    monkeypatch.setattr(get_settings(), "storage_backend", "local")


def _create_kb(client, headers, name="研发知识库"):
    resp = client.post("/api/v1/knowledge-bases", json={"name": name, "description": "desc", "tags": ["a"]}, headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


def test_kb_crud(client, admin_headers):
    kb = _create_kb(client, admin_headers)
    assert kb["name"] == "研发知识库"

    got = client.get(f"/api/v1/knowledge-bases/{kb['id']}", headers=admin_headers)
    assert got.status_code == 200
    assert got.json()["data"]["id"] == kb["id"]

    listed = client.get("/api/v1/knowledge-bases", headers=admin_headers)
    assert listed.status_code == 200
    assert any(k["id"] == kb["id"] for k in listed.json()["data"])

    updated = client.patch(f"/api/v1/knowledge-bases/{kb['id']}", json={"name": "新名称"}, headers=admin_headers)
    assert updated.status_code == 200
    assert updated.json()["data"]["name"] == "新名称"

    archived = client.post(f"/api/v1/knowledge-bases/{kb['id']}/archive", headers=admin_headers)
    assert archived.json()["data"]["status"] == "archived"

    deleted = client.delete(f"/api/v1/knowledge-bases/{kb['id']}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/knowledge-bases/{kb['id']}", headers=admin_headers).status_code == 404


def test_kb_members(client, admin_headers):
    kb = _create_kb(client, admin_headers)
    me = client.get("/api/v1/auth/me", headers=admin_headers).json()["data"]
    add = client.post(
        f"/api/v1/knowledge-bases/{kb['id']}/members",
        json={"user_id": me["id"], "access_level": "editor"},
        headers=admin_headers,
    )
    assert add.status_code == 201
    members = client.get(f"/api/v1/knowledge-bases/{kb['id']}/members", headers=admin_headers).json()["data"]
    assert any(m["user_id"] == me["id"] for m in members)


def test_upload_txt_and_process(client, admin_headers, local_storage):
    kb = _create_kb(client, admin_headers)
    content = "第一章 引言\n\n这是第一段内容。\n\n这是第二段内容，包含更多文字。\n" * 3
    data = content.encode("utf-8")

    upload = client.post(
        f"/api/v1/documents/upload/{kb['id']}",
        files={"file": ("doc.txt", io.BytesIO(data), "text/plain")},
        headers=admin_headers,
    )
    assert upload.status_code == 201, upload.text
    doc = upload.json()["data"]
    assert doc["status"] == "ready"
    assert doc["file_type"] == "txt"

    detail = client.get(f"/api/v1/documents/{doc['id']}", headers=admin_headers).json()["data"]
    assert detail["status"] == "ready"

    chunks = client.get(f"/api/v1/documents/{doc['id']}/chunks", headers=admin_headers).json()["data"]
    assert len(chunks) >= 1
    assert chunks[0]["content"]

    tasks = client.get(f"/api/v1/documents/{doc['id']}/tasks", headers=admin_headers).json()["data"]
    assert tasks and tasks[0]["status"] == "succeeded"
