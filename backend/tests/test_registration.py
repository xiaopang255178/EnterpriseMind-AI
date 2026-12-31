def _register(client, email, invite_code=None, org_name=""):
    payload = {"name": "新用户", "email": email, "password": "Passw0rd!"}
    if invite_code:
        payload["invite_code"] = invite_code
    if org_name:
        payload["org_name"] = org_name
    return client.post("/api/v1/auth/register", json=payload)


def _mode(client, admin_headers, mode):
    r = client.put("/api/v1/platform/settings", json={"register_mode": mode}, headers=admin_headers)
    assert r.status_code == 200, r.text


def _invite(client, admin_headers, **kw):
    return client.post("/api/v1/platform/invite-codes", json=kw, headers=admin_headers)


def _org_of(client, admin_headers, org_id):
    items = client.get("/api/v1/platform/organizations", headers=admin_headers).json()["data"]["items"]
    return next(o for o in items if o["id"] == org_id)


def test_policy_endpoint_and_closed_mode(client, admin_headers):
    assert client.get("/api/v1/auth/registration-policy").json()["data"]["mode"] == "open"
    _mode(client, admin_headers, "closed")
    assert client.get("/api/v1/auth/registration-policy").json()["data"]["mode"] == "closed"
    r = _register(client, "closed@example.com")
    assert r.status_code == 403, r.text
    assert "未开放注册" in r.json()["message"]
    assert r.json()["data"] is None


def test_invite_mode_requires_valid_code_and_grants_bonus(client, admin_headers):
    _mode(client, admin_headers, "invite")
    r0 = _register(client, "nocode@example.com")
    assert r0.status_code == 400 and "邀请码无效或已用尽" in r0.json()["message"]
    r1 = _register(client, "bad@example.com", invite_code="NOTEXIST")
    assert r1.status_code == 400

    inv = _invite(client, admin_headers, max_uses=1, bonus_qa=30, note="试用").json()["data"]
    ok1 = _register(client, "good@example.com", invite_code=inv["code"].lower())
    assert ok1.status_code == 201, ok1.text
    org = _org_of(client, admin_headers, ok1.json()["data"]["user"]["org_id"])
    assert org["quota_qa_total"] == 130  # 默认 100 + 邀请码 30
    assert org["quota_docs_total"] == 20

    codes = client.get("/api/v1/platform/invite-codes", headers=admin_headers).json()["data"]
    mine = next(c for c in codes if c["code"] == inv["code"])
    assert mine["used_count"] == 1 and mine["exhausted"] is True

    r2 = _register(client, "late@example.com", invite_code=inv["code"])
    assert r2.status_code == 400


def test_invite_expired_disabled_and_default_quota(client, admin_headers):
    _mode(client, admin_headers, "invite")
    assert client.put("/api/v1/platform/settings", json={"default_quota_qa": 80}, headers=admin_headers).status_code == 200

    exp = _invite(client, admin_headers, max_uses=5, expires_at="2020-01-01T00:00:00Z").json()["data"]
    assert exp["expired"] is True
    assert _register(client, "expired@example.com", invite_code=exp["code"]).status_code == 400

    off = _invite(client, admin_headers, max_uses=5).json()["data"]
    client.patch(f"/api/v1/platform/invite-codes/{off['id']}", json={"enabled": False}, headers=admin_headers)
    assert _register(client, "disabled@example.com", invite_code=off["code"]).status_code == 400

    good = _invite(client, admin_headers, max_uses=2).json()["data"]
    ok1 = _register(client, "ok2@example.com", invite_code=good["code"])
    assert ok1.status_code == 201, ok1.text
    org = _org_of(client, admin_headers, ok1.json()["data"]["user"]["org_id"])
    assert org["quota_qa_total"] == 80 and org["quota_docs_total"] == 20

    ok2 = _register(client, "ok3@example.com", invite_code=good["code"])
    assert ok2.status_code == 201, ok2.text

    # 邮箱已存在时返回 409 且不消耗邀请码
    dup_inv = _invite(client, admin_headers, max_uses=1).json()["data"]
    dup = _register(client, "ok2@example.com", invite_code=dup_inv["code"])
    assert dup.status_code == 409
    codes = client.get("/api/v1/platform/invite-codes", headers=admin_headers).json()["data"]
    assert next(c for c in codes if c["code"] == dup_inv["code"])["used_count"] == 0