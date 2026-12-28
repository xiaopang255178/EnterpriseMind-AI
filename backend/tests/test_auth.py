from sqlalchemy import select

from app.models import User


def test_login_success_returns_tokens(client) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@enterprisemind.ai", "password": "Admin@123"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["code"] == 0
    token = body["data"]["token"]
    assert token["access_token"] and token["refresh_token"]
    assert token["token_type"] == "bearer"
    assert body["data"]["user"]["roles"] == ["owner"]


def test_login_wrong_password(client) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@enterprisemind.ai", "password": "wrong-pass"},
    )
    assert resp.status_code == 401
    assert resp.json()["code"] == 401


def test_me_requires_token(client) -> None:
    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 401


def test_me_with_token(client, admin_headers) -> None:
    resp = client.get("/api/v1/auth/me", headers=admin_headers)
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["email"] == "admin@enterprisemind.ai"
    assert "owner" in data["roles"]
    assert "system:manage" in data["permissions"]


def test_refresh_token_flow(client) -> None:
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@enterprisemind.ai", "password": "Admin@123"},
    ).json()["data"]["token"]
    resp = client.post("/api/v1/auth/refresh", json={"refresh_token": login["refresh_token"]})
    assert resp.status_code == 200
    assert resp.json()["data"]["access_token"]


def test_access_token_cannot_be_used_as_refresh(client, admin_headers) -> None:
    access = admin_headers["Authorization"].split(" ")[1]
    resp = client.post("/api/v1/auth/refresh", json={"refresh_token": access})
    assert resp.status_code == 401


def test_password_is_hashed(db_session) -> None:
    user = db_session.scalar(select(User).where(User.email == "admin@enterprisemind.ai"))
    assert user is not None
    assert user.password_hash != "Admin@123"
    assert user.password_hash.startswith("$2")