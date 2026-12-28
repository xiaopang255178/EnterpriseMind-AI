def test_org_crud(client, admin_headers) -> None:
    lst = client.get("/api/v1/organizations", headers=admin_headers).json()["data"]
    assert any(o["slug"] == "demo" for o in lst)

    create = client.post("/api/v1/organizations", headers=admin_headers, json={"name": "Acme"})
    assert create.status_code == 201
    org = create.json()["data"]
    assert org["slug"] == "acme"
    oid = org["id"]

    assert client.get(f"/api/v1/organizations/{oid}", headers=admin_headers).status_code == 200

    patched = client.patch(
        f"/api/v1/organizations/{oid}",
        headers=admin_headers,
        json={"name": "Acme Corp"},
    )
    assert patched.json()["data"]["name"] == "Acme Corp"

    dup = client.post("/api/v1/organizations", headers=admin_headers, json={"name": "Acme"})
    assert dup.status_code == 409

    own = next(o for o in lst if o["slug"] == "demo")
    assert client.delete(f"/api/v1/organizations/{own['id']}", headers=admin_headers).status_code == 400

    assert client.delete(f"/api/v1/organizations/{oid}", headers=admin_headers).status_code == 200
    assert client.get(f"/api/v1/organizations/{oid}", headers=admin_headers).status_code == 404


def test_new_org_gets_default_roles(client, admin_headers) -> None:
    create = client.post(
        "/api/v1/organizations",
        headers=admin_headers,
        json={"name": "Beta Works", "slug": "beta"},
    )
    assert create.status_code == 201
    roles = client.get("/api/v1/roles", headers=admin_headers).json()["data"]
    assert all(r["org_id"] == 1 for r in roles)


def test_orgs_require_auth(client) -> None:
    assert client.get("/api/v1/organizations").status_code == 401