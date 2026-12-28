def test_builtin_roles_and_permissions(client, admin_headers) -> None:
    roles = client.get("/api/v1/roles", headers=admin_headers).json()["data"]
    codes = {r["code"] for r in roles}
    assert {"owner", "admin", "member", "viewer"} <= codes
    owner = next(r for r in roles if r["code"] == "owner")
    assert "system:manage" in owner["permissions"]

    perms = client.get("/api/v1/permissions", headers=admin_headers).json()["data"]
    assert any(p["code"] == "kb:read" for p in perms)


def test_role_crud(client, admin_headers) -> None:
    create = client.post(
        "/api/v1/roles",
        headers=admin_headers,
        json={
            "code": "qa",
            "name": "质量保障",
            "description": "测试角色",
            "permission_codes": ["kb:read", "qa:ask"],
        },
    )
    assert create.status_code == 201
    role = create.json()["data"]
    assert set(role["permissions"]) == {"kb:read", "qa:ask"}
    rid = role["id"]

    patch = client.patch(
        f"/api/v1/roles/{rid}",
        headers=admin_headers,
        json={"name": "QA", "permission_codes": ["doc:read"]},
    )
    assert patch.status_code == 200
    assert patch.json()["data"]["name"] == "QA"
    assert patch.json()["data"]["permissions"] == ["doc:read"]

    assert client.delete(f"/api/v1/roles/{rid}", headers=admin_headers).status_code == 200
    assert client.get(f"/api/v1/roles/{rid}", headers=admin_headers).status_code == 404


def test_system_role_cannot_be_deleted(client, admin_headers) -> None:
    roles = client.get("/api/v1/roles", headers=admin_headers).json()["data"]
    member = next(r for r in roles if r["code"] == "member")
    assert client.delete(f"/api/v1/roles/{member['id']}", headers=admin_headers).status_code == 400


def test_unknown_permission_rejected(client, admin_headers) -> None:
    resp = client.post(
        "/api/v1/roles",
        headers=admin_headers,
        json={"code": "xr", "name": "XR", "permission_codes": ["nope:x"]},
    )
    assert resp.status_code == 400