def test_user_crud(client, admin_headers) -> None:
    resp = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={"email": "lin@enterprisemind.ai", "password": "secret123", "display_name": "Lin"},
    )
    assert resp.status_code == 201
    u = resp.json()["data"]
    assert u["email"] == "lin@enterprisemind.ai"
    assert u["roles"] == ["member"]
    uid = u["id"]

    lst = client.get("/api/v1/users", headers=admin_headers).json()["data"]
    assert any(x["id"] == uid for x in lst)

    got = client.get(f"/api/v1/users/{uid}", headers=admin_headers)
    assert got.status_code == 200

    patched = client.patch(
        f"/api/v1/users/{uid}",
        headers=admin_headers,
        json={"display_name": "Lin Chen", "role_code": "admin"},
    )
    assert patched.status_code == 200
    assert patched.json()["data"]["display_name"] == "Lin Chen"
    assert patched.json()["data"]["roles"] == ["admin"]

    deleted = client.delete(f"/api/v1/users/{uid}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/users/{uid}", headers=admin_headers).status_code == 404


def test_new_user_can_login(client, admin_headers) -> None:
    client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={"email": "dev@enterprisemind.ai", "password": "secret123"},
    )
    resp = client.post("/api/v1/auth/login", json={"email": "dev@enterprisemind.ai", "password": "secret123"})
    assert resp.status_code == 200
    assert "member" in resp.json()["data"]["user"]["roles"]


def test_duplicate_email_rejected(client, admin_headers) -> None:
    resp = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={"email": "admin@enterprisemind.ai", "password": "secret123"},
    )
    assert resp.status_code == 409


def test_users_require_auth(client) -> None:
    assert client.get("/api/v1/users").status_code == 401