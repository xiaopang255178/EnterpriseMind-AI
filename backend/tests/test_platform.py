import io

from sqlalchemy import select

from app.models import AuditLog, EmbeddingConfig, ModelConfig, User
from app.services.llm import resolve_chat_model, resolve_embedding
from app.services.platform_settings import get_platform_settings


def _register(client, email="newuser@example.com", name="新用户", password="Passw0rd!"):
    return client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": password})


def _user_headers(client, email="newuser@example.com"):
    data = _register(client, email=email).json()["data"]
    return {"Authorization": f"Bearer {data['token']['access_token']}"}, data


def _admin_org_id(db_session) -> int:
    admin = db_session.scalar(select(User).where(User.email == "admin@enterprisemind.ai"))
    return admin.org_id


def _platform_model(db_session, name="平台默认"):
    m = ModelConfig(
        org_id=None,
        scope="platform",
        name=name,
        provider_type="ollama",
        base_url="",
        api_key_encrypted="",
        model_name="platform-model",
        timeout_seconds=5,
        is_default=True,
        enabled=True,
    )
    db_session.add(m)
    db_session.commit()
    return m


def _kb_and_doc(client, headers, name="T3 测试库"):
    kb = client.post("/api/v1/knowledge-bases", json={"name": name}, headers=headers).json()["data"]
    client.post(
        f"/api/v1/documents/upload/{kb['id']}",
        files={"file": ("doc.txt", io.BytesIO("企业级知识库平台支持多租户隔离与 RAG 问答。\n".encode("utf-8")), "text/plain")},
        headers=headers,
    )
    return kb


def test_me_reports_platform_admin_true(client, admin_headers):
    r = client.get("/api/v1/auth/me", headers=admin_headers)
    assert r.status_code == 200
    assert r.json()["data"]["is_platform_admin"] is True


def test_registered_user_is_not_platform_admin(client, db_session):
    r = _register(client)
    assert r.status_code == 201, r.text
    data = r.json()["data"]
    assert data["user"]["is_platform_admin"] is False
    headers = {"Authorization": f"Bearer {data['token']['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=headers).json()["data"]
    assert me["is_platform_admin"] is False

    defaults = get_platform_settings(db_session)
    assert defaults["register_mode"] in ("open", "invite", "closed")
    assert defaults["default_quota_qa"] == 100
    assert defaults["default_quota_docs"] == 20


def test_resolve_chat_model_order(client, db_session, admin_headers):
    org_id = _admin_org_id(db_session)
    assert resolve_chat_model(db_session, org_id) == (None, None)

    pm = _platform_model(db_session)
    model, src = resolve_chat_model(db_session, org_id)
    assert src == "platform" and model.id == pm.id

    om = ModelConfig(
        org_id=org_id, name="组织模型", provider_type="ollama", base_url="", api_key_encrypted="",
        model_name="org-model", timeout_seconds=5, is_default=True, enabled=True,
    )
    db_session.add(om)
    db_session.commit()
    model, src = resolve_chat_model(db_session, org_id)
    assert src == "org" and model.id == om.id

    assert resolve_embedding(db_session, org_id) == (None, None)
    pe = EmbeddingConfig(org_id=None, scope="platform", name="平台E", model_name="e", dimension=1536, is_active=True)
    db_session.add(pe)
    db_session.commit()
    cfg, esrc = resolve_embedding(db_session, org_id)
    assert esrc == "platform" and cfg.id == pe.id

    cfg_out = client.get("/api/v1/settings/api", headers=admin_headers).json()["data"]
    assert cfg_out["platform_fallback"] is False


def test_ask_reports_model_source_and_notice(client, admin_headers, db_session, local_storage):
    kb = _kb_and_doc(client, admin_headers)
    r = client.post("/api/v1/qa/ask", json={"question": "知识库支持什么？", "kb_id": kb["id"]}, headers=admin_headers).json()["data"]
    assert r["model_source"] is None
    assert "未配置模型" in r["notice"]

    _platform_model(db_session)
    r2 = client.post("/api/v1/qa/ask", json={"question": "知识库支持什么？", "kb_id": kb["id"]}, headers=admin_headers).json()["data"]
    assert r2["model_source"] == "platform"
    assert r2["notice"] == ""
    assert r2["refused"] is False

    cfg_out = client.get("/api/v1/settings/api", headers=admin_headers).json()["data"]
    assert cfg_out["platform_fallback"] is True
    assert cfg_out["platform_model"] == "platform-model"


# ── T4：平台路由组 ──
def test_platform_requires_platform_admin(client, admin_headers):
    uh, _ = _user_headers(client)
    assert client.get("/api/v1/platform/overview", headers=uh).status_code == 403
    r = client.get("/api/v1/platform/overview", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()["data"]
    for key in ("organizations", "users", "documents", "conversations", "platform_model_ready", "register_mode"):
        assert key in data
    assert data["organizations"] >= 2


def test_platform_model_pool_crud_and_masking(client, admin_headers, db_session):
    r = client.post(
        "/api/v1/platform/models",
        json={"name": "平台主模型", "model_name": "deepseek-chat", "base_url": "", "api_key": "sk-secret1234", "provider_type": "ollama"},
        headers=admin_headers,
    )
    assert r.status_code == 201, r.text
    first = r.json()["data"]
    assert first["scope"] == "platform"
    assert first["has_api_key"] is True
    assert first["api_key_masked"] == "****1234"
    assert "api_key" not in first
    assert "sk-secret" not in r.text
    assert first["is_default"] is True  # 池中第一个自动成为默认

    r2 = client.post(
        "/api/v1/platform/models",
        json={"name": "平台备用模型", "model_name": "qwen", "is_default": True, "provider_type": "ollama"},
        headers=admin_headers,
    )
    second = r2.json()["data"]
    assert second["is_default"] is True
    rows = client.get("/api/v1/platform/models", headers=admin_headers).json()["data"]
    assert sum(1 for m in rows if m["is_default"]) == 1

    # 更新 Key 只回显尾号
    upd = client.patch(f"/api/v1/platform/models/{first['id']}", json={"api_key": "sk-new9999", "name": "平台主模型2"}, headers=admin_headers)
    assert upd.status_code == 200
    assert upd.json()["data"]["api_key_masked"] == "****9999"

    # 测试连接（本地拒绝，快速返回 ok=False 而不是 500）
    t = client.post(f"/api/v1/platform/models/{second['id']}/test", headers=admin_headers)
    assert t.status_code == 200 and t.json()["data"]["ok"] is False

    d = client.delete(f"/api/v1/platform/models/{second['id']}", headers=admin_headers)
    assert d.status_code == 200
    assert len(client.get("/api/v1/platform/models", headers=admin_headers).json()["data"]) == 1
    # 把剩余的平台模型重新设为默认，供下面的回退断言使用
    assert client.patch(f"/api/v1/platform/models/{first['id']}", json={"is_default": True}, headers=admin_headers).status_code == 200

    # 平台操作写审计（module=platform, detail.platform=true）
    logs = [
        log
        for log in db_session.scalars(select(AuditLog).where(AuditLog.module == "platform")).all()
        if log.action.startswith("platform_")
    ]
    assert len(logs) >= 3
    assert all(log.detail.get("platform") is True for log in logs)

    # 平台 Key 生效：管理员组织没有自配模型时走平台默认
    model, src = resolve_chat_model(db_session, _admin_org_id(db_session))
    assert src == "platform" and model.id == first["id"]


def test_platform_embeddings_pool(client, admin_headers):
    r = client.post(
        "/api/v1/platform/embeddings",
        json={"name": "平台 Embedding", "model_name": "text-embedding-3-small", "base_url": "", "api_key": "sk-em-abcd", "dimension": 1536},
        headers=admin_headers,
    )
    assert r.status_code == 201, r.text
    e = r.json()["data"]
    assert e["scope"] == "platform" and e["is_active"] is True
    assert e["api_key_masked"] == "****abcd"
    rows = client.get("/api/v1/platform/embeddings", headers=admin_headers).json()["data"]
    assert len(rows) == 1
    d = client.delete(f"/api/v1/platform/embeddings/{e['id']}", headers=admin_headers)
    assert d.status_code == 200


def test_platform_organizations_list_and_patch(client, admin_headers):
    uh, reg = _user_headers(client, email="orguser@example.com")
    org_id = reg["user"]["org_id"]
    listing = client.get("/api/v1/platform/organizations", headers=admin_headers).json()["data"]
    assert listing["total"] >= 2
    item = next(o for o in listing["items"] if o["id"] == org_id)
    assert item["users"] == 1 and item["quota_qa_total"] == 100 and item["has_own_model"] is False

    p = client.patch(
        f"/api/v1/platform/organizations/{org_id}",
        json={"status": "suspended", "quota_qa_total": 50, "quota_docs_total": 5},
        headers=admin_headers,
    )
    assert p.status_code == 200, p.text
    assert p.json()["data"]["status"] == "suspended" and p.json()["data"]["quota_qa_total"] == 50

    bad = client.patch(f"/api/v1/platform/organizations/{org_id}", json={"status": "weird"}, headers=admin_headers)
    assert bad.status_code == 422
    assert client.patch("/api/v1/platform/organizations/99999", json={"status": "active"}, headers=admin_headers).status_code == 404

    found = client.get(f"/api/v1/platform/organizations?query={item['slug']}", headers=admin_headers).json()["data"]
    assert found["total"] == 1 and found["items"][0]["id"] == org_id


def test_platform_invites_and_settings(client, admin_headers):
    # 先在开放模式注册一个普通用户（后面用来验证 403）
    uh, _ = _user_headers(client, email="plain@example.com")
    r = client.post("/api/v1/platform/invite-codes", json={"note": "试用批次", "max_uses": 2, "bonus_qa": 30}, headers=admin_headers)
    assert r.status_code == 201, r.text
    inv = r.json()["data"]
    assert len(inv["code"]) == 8 and inv["used_count"] == 0 and inv["expired"] is False

    custom = client.post("/api/v1/platform/invite-codes", json={"code": "testcode1", "max_uses": 1}, headers=admin_headers).json()["data"]
    assert custom["code"] == "TESTCODE1"
    assert client.post("/api/v1/platform/invite-codes", json={"code": "TESTCODE1"}, headers=admin_headers).status_code == 409
    assert client.post("/api/v1/platform/invite-codes", json={"code": "ab"}, headers=admin_headers).status_code == 400

    off = client.patch(f"/api/v1/platform/invite-codes/{inv['id']}", json={"enabled": False}, headers=admin_headers)
    assert off.status_code == 200 and off.json()["data"]["enabled"] is False
    assert client.delete(f"/api/v1/platform/invite-codes/{inv['id']}", headers=admin_headers).status_code == 200

    s = client.get("/api/v1/platform/settings", headers=admin_headers).json()["data"]
    assert set(s.keys()) >= {"register_mode", "default_quota_qa", "default_quota_docs"}
    put = client.put("/api/v1/platform/settings", json={"register_mode": "invite", "default_quota_qa": 80}, headers=admin_headers)
    assert put.status_code == 200 and put.json()["data"]["register_mode"] == "invite" and put.json()["data"]["default_quota_qa"] == 80
    assert client.put("/api/v1/platform/settings", json={"register_mode": "weird"}, headers=admin_headers).status_code == 422
    ov = client.get("/api/v1/platform/overview", headers=admin_headers).json()["data"]
    assert ov["register_mode"] == "invite" and ov["default_quota_qa"] == 80

    # 普通用户不能改平台设置
    assert client.put("/api/v1/platform/settings", json={"register_mode": "open"}, headers=uh).status_code == 403