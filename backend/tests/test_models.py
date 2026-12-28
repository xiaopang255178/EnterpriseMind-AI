def _create(client, headers, name="GPT-4o-mini", provider="openai_compatible", model="gpt-4o-mini"):
    return client.post(
        "/api/v1/models/configs",
        json={
            "name": name,
            "provider_type": provider,
            "base_url": "https://api.example.com/v1",
            "api_key": "sk-test-1234567890",
            "model_name": model,
            "timeout_seconds": 30,
            "is_default": True,
        },
        headers=headers,
    )


def test_model_config_crud(client, admin_headers):
    resp = _create(client, admin_headers)
    assert resp.status_code == 201, resp.text
    m = resp.json()["data"]
    assert m["has_api_key"] is True
    assert "api_key" not in m  # 密钥不返回

    listed = client.get("/api/v1/models/configs", headers=admin_headers).json()["data"]
    assert any(c["id"] == m["id"] for c in listed)

    got = client.get(f"/api/v1/models/configs/{m['id']}", headers=admin_headers).json()["data"]
    assert got["model_name"] == "gpt-4o-mini"

    updated = client.patch(
        f"/api/v1/models/configs/{m['id']}",
        json={"model_name": "gpt-4o", "timeout_seconds": 90},
        headers=admin_headers,
    )
    assert updated.json()["data"]["model_name"] == "gpt-4o"
    assert updated.json()["data"]["timeout_seconds"] == 90

    deleted = client.delete(f"/api/v1/models/configs/{m['id']}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/models/configs/{m['id']}", headers=admin_headers).status_code == 404


def test_model_test_endpoint(client, admin_headers):
    m = _create(client, admin_headers).json()["data"]
    test = client.post(f"/api/v1/models/configs/{m['id']}/test", headers=admin_headers)
    assert test.status_code == 200
    data = test.json()["data"]
    assert data["ok"] in (True, False)  # 不可达地址返回 ok:False，但接口不报错


def test_embedding_config_crud(client, admin_headers):
    resp = client.post(
        "/api/v1/models/embedding-configs",
        json={
            "name": "text-embedding-3",
            "provider_type": "openai_compatible",
            "base_url": "https://api.example.com/v1",
            "api_key": "sk-em-1234567890",
            "model_name": "text-embedding-3-small",
            "dimension": 1536,
            "is_active": True,
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201, resp.text
    e = resp.json()["data"]
    assert e["has_api_key"] is True
    assert e["is_active"] is True

    listed = client.get("/api/v1/models/embedding-configs", headers=admin_headers).json()["data"]
    assert any(c["id"] == e["id"] for c in listed)

    updated = client.patch(
        f"/api/v1/models/embedding-configs/{e['id']}",
        json={"dimension": 1024, "is_active": False},
        headers=admin_headers,
    )
    assert updated.json()["data"]["dimension"] == 1024
    assert updated.json()["data"]["is_active"] is False

    deleted = client.delete(f"/api/v1/models/embedding-configs/{e['id']}", headers=admin_headers)
    assert deleted.status_code == 200
