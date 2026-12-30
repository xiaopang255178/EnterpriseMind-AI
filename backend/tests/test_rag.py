import io

import pytest

from app.core.config import get_settings


@pytest.fixture()
def local_storage(monkeypatch):
    monkeypatch.setattr(get_settings(), "storage_backend", "local")


def _kb(client, headers, name="RAG 测试库"):
    resp = client.post("/api/v1/knowledge-bases", json={"name": name}, headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


def _upload(client, headers, kb_id, content="企业级知识库平台支持多租户隔离与 RAG 问答。\n\n文档解析支持 PDF、DOCX、TXT。\n"):
    return client.post(
        f"/api/v1/documents/upload/{kb_id}",
        files={"file": ("doc.txt", io.BytesIO(content.encode("utf-8")), "text/plain")},
        headers=headers,
    ).json()["data"]


def test_rag_ask_with_citations(client, admin_headers, local_storage):
    kb = _kb(client, admin_headers)
    _upload(client, admin_headers, kb["id"])

    resp = client.post(
        "/api/v1/qa/ask",
        json={"question": "什么是 RAG 问答？", "kb_id": kb["id"]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["refused"] is False
    assert data["answer"]
    assert len(data["citations"]) >= 1


def test_rag_refuse_when_no_context(client, admin_headers, local_storage):
    kb = _kb(client, admin_headers, name="空库")
    resp = client.post(
        "/api/v1/qa/ask",
        json={"question": "量子力学是什么", "kb_id": kb["id"]},
        headers=admin_headers,
    )
    data = resp.json()["data"]
    assert data["refused"] is True
    assert data["citations"] == []


def test_ask_filters_and_metrics(client, admin_headers, local_storage):
    kb = _kb(client, admin_headers, name="筛选库")
    doc = _upload(client, admin_headers, kb["id"])

    resp = client.post(
        "/api/v1/qa/ask",
        json={"question": "知识库支持哪些格式？", "kb_id": kb["id"], "days": 7, "document_id": doc["id"]},
        headers=admin_headers,
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["refused"] is False
    assert data["latency_ms"] >= 0
    assert 0.6 <= data["confidence"] <= 0.96

    # 指定不存在的文档 → 无依据拒答，置信度为 0
    resp2 = client.post(
        "/api/v1/qa/ask",
        json={"question": "知识库支持哪些格式？", "kb_id": kb["id"], "document_id": 999999},
        headers=admin_headers,
    )
    data2 = resp2.json()["data"]
    assert data2["refused"] is True
    assert data2["confidence"] == 0.0


def test_conversations(client, admin_headers, local_storage):
    kb = _kb(client, admin_headers, name="会话库")
    _upload(client, admin_headers, kb["id"])
    ask = client.post("/api/v1/qa/ask", json={"question": "知识库支持哪些格式？", "kb_id": kb["id"]}, headers=admin_headers)
    assert ask.status_code == 200

    convs = client.get("/api/v1/qa/conversations", headers=admin_headers).json()["data"]
    assert len(convs) >= 1
    conv_id = convs[0]["id"]

    msgs = client.get(f"/api/v1/qa/conversations/{conv_id}/messages", headers=admin_headers).json()["data"]
    assert len(msgs) >= 2
    assert any(m["role"] == "user" for m in msgs)
    assert any(m["role"] == "assistant" for m in msgs)

    fb = client.post(
        f"/api/v1/qa/messages/{msgs[1]['id']}/feedback",
        json={"rating": "up", "comment": "很好"},
        headers=admin_headers,
    )
    assert fb.status_code == 201
