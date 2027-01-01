"""组织管理员添加成员 + 平台管理员按组织控制是否允许添加成员。"""


def _register_owner(client, email: str, name: str = "组织所有者") -> dict:
    r = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "Passw0rd!"},
    )
    assert r.status_code == 201, r.text
    data = r.json()["data"]
    return {
        "headers": {"Authorization": f"Bearer {data['token']['access_token']}"},
        "user": data["user"],
    }


def _login(client, email: str, password: str = "Passw0rd!") -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['data']['token']['access_token']}"}


def _set_allow_member_add(client, admin_headers, org_id: int, allow: bool) -> None:
    r = client.patch(
        f"/api/v1/platform/organizations/{org_id}",
        headers=admin_headers,
        json={"allow_member_add": allow},
    )
    assert r.status_code == 200, r.text
    assert r.json()["data"]["allow_member_add"] is allow


def test_org_owner_and_admin_can_add_members(client, admin_headers):
    owner = _register_owner(client, "owner@acme.test")
    org_id = owner["user"]["org_id"]

    # 组织默认允许添加成员
    org = client.get(f"/api/v1/organizations/{org_id}", headers=owner["headers"]).json()["data"]
    assert org["allow_member_add"] is True

    # 所有者添加一名普通成员（不指定角色默认 member）
    r = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff1@acme.test", "password": "Passw0rd!", "display_name": "员工一"},
    )
    assert r.status_code == 201, r.text
    member = r.json()["data"]
    assert member["org_id"] == org_id
    assert member["roles"] == ["member"]
    assert member["display_name"] == "员工一"

    # 新成员归属同一组织，用邮箱可直接登录
    member_headers = _login(client, "staff1@acme.test")
    me = client.get("/api/v1/auth/me", headers=member_headers).json()["data"]
    assert me["org_id"] == org_id
    assert me["roles"] == ["member"]

    # 所有者把另一名成员设为组织管理员，管理员也可以继续添加成员（但不能授予 owner）
    r2 = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff2@acme.test", "password": "Passw0rd!", "role_code": "admin"},
    )
    assert r2.status_code == 201, r2.text
    assert r2.json()["data"]["roles"] == ["admin"]
    org_admin_headers = _login(client, "staff2@acme.test")
    r3 = client.post(
        "/api/v1/users",
        headers=org_admin_headers,
        json={"email": "staff3@acme.test", "password": "Passw0rd!"},
    )
    assert r3.status_code == 201, r3.text
    denied = client.post(
        "/api/v1/users",
        headers=org_admin_headers,
        json={"email": "boss2@acme.test", "password": "Passw0rd!", "role_code": "owner"},
    )
    assert denied.status_code == 403
    assert "所有者" in denied.json()["message"]


def test_plain_member_cannot_add_or_manage_members(client):
    owner = _register_owner(client, "owner2@acme.test")
    client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff4@acme.test", "password": "Passw0rd!"},
    )
    member_headers = _login(client, "staff4@acme.test")

    r = client.post(
        "/api/v1/users",
        headers=member_headers,
        json={"email": "intruder@acme.test", "password": "Passw0rd!"},
    )
    assert r.status_code == 403
    assert "管理员" in r.json()["message"]

    # 成员可以修改自己的昵称与密码，但不能改角色 / 状态
    me = client.get("/api/v1/auth/me", headers=member_headers).json()["data"]
    ok_patch = client.patch(f"/api/v1/users/{me['id']}", headers=member_headers, json={"display_name": "改名了"})
    assert ok_patch.status_code == 200
    assert ok_patch.json()["data"]["display_name"] == "改名了"
    bad_patch = client.patch(f"/api/v1/users/{me['id']}", headers=member_headers, json={"role_code": "owner"})
    assert bad_patch.status_code == 400

    # 成员不能修改/移除其他成员
    colleagues = client.get("/api/v1/users", headers=owner["headers"]).json()["data"]
    other = next(u for u in colleagues if u["email"] == "owner2@acme.test")
    assert client.patch(f"/api/v1/users/{other['id']}", headers=member_headers, json={"status": "disabled"}).status_code == 403
    assert client.delete(f"/api/v1/users/{other['id']}", headers=member_headers).status_code == 403


def test_platform_admin_can_disable_member_add_per_org(client, admin_headers):
    owner = _register_owner(client, "owner3@acme.test")
    org_id = owner["user"]["org_id"]

    # 平台管理员关闭该组织的「允许添加成员」
    _set_allow_member_add(client, admin_headers, org_id, False)
    items = client.get("/api/v1/platform/organizations?page_size=100", headers=admin_headers).json()["data"]["items"]
    mine = next(o for o in items if o["id"] == org_id)
    assert mine["allow_member_add"] is False

    blocked = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff5@acme.test", "password": "Passw0rd!"},
    )
    assert blocked.status_code == 403
    assert "未开放添加成员" in blocked.json()["message"]

    # 重新开启后可以正常添加
    _set_allow_member_add(client, admin_headers, org_id, True)
    allowed = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff5@acme.test", "password": "Passw0rd!"},
    )
    assert allowed.status_code == 201, allowed.text


def test_only_platform_admin_can_toggle_member_add(client):
    owner = _register_owner(client, "owner4@acme.test")
    org_id = owner["user"]["org_id"]
    r = client.patch(f"/api/v1/platform/organizations/{org_id}", headers=owner["headers"], json={"allow_member_add": False})
    assert r.status_code == 403


def test_org_admin_role_changes_are_limited(client):
    owner = _register_owner(client, "owner5@acme.test")
    r = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "orgadmin@acme.test", "password": "Passw0rd!", "role_code": "admin"},
    )
    org_admin_id = r.json()["data"]["id"]
    org_admin_headers = _login(client, "orgadmin@acme.test")

    # 组织管理员可以调整普通成员角色
    m = client.post(
        "/api/v1/users",
        headers=owner["headers"],
        json={"email": "staff6@acme.test", "password": "Passw0rd!"},
    ).json()["data"]
    promoted = client.patch(f"/api/v1/users/{m['id']}", headers=org_admin_headers, json={"role_code": "viewer"})
    assert promoted.status_code == 200
    assert promoted.json()["data"]["roles"] == ["viewer"]

    # 组织管理员不能修改所有者账号，也不能把自己改成 owner
    owner_id = owner["user"]["id"]
    assert client.patch(f"/api/v1/users/{owner_id}", headers=org_admin_headers, json={"display_name": "x"}).status_code == 403
    assert client.patch(f"/api/v1/users/{org_admin_id}", headers=org_admin_headers, json={"role_code": "owner"}).status_code == 400
    # 组织管理员不能删除所有者
    assert client.delete(f"/api/v1/users/{owner_id}", headers=org_admin_headers).status_code == 403
