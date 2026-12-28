from sqlalchemy import select

from app.core.security import hash_password
from app.db.seed import ensure_org_roles
from app.models import Role, User, UserRole


def _make_viewer(db, admin_user) -> User:
    viewer = User(
        org_id=admin_user.org_id,
        username="viewer1",
        email="viewer1@enterprisemind.ai",
        password_hash=hash_password("Viewer@123"),
        display_name="只读成员",
        status="active",
    )
    db.add(viewer)
    db.flush()
    ensure_org_roles(db, admin_user.org_id)
    role = db.scalar(select(Role).where(Role.org_id == admin_user.org_id, Role.code == "viewer"))
    db.add(UserRole(user_id=viewer.id, role_id=role.id))
    db.commit()
    return viewer


def test_audit_logs_recorded(client, admin_headers):
    resp = client.post("/api/v1/knowledge-bases", json={"name": "审计测试库"}, headers=admin_headers)
    assert resp.status_code == 201, resp.text

    logs = client.get("/api/v1/audit/logs", headers=admin_headers).json()["data"]
    assert logs["total"] >= 1
    assert any("knowledge-bases" in l["action"] for l in logs["items"])


def test_analytics_overview(client, admin_headers):
    resp = client.get("/api/v1/analytics/overview", headers=admin_headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    for key in ("knowledge_bases", "documents_total", "document_success_rate", "qa_count", "active_users"):
        assert key in data


def test_rbac_viewer_cannot_create_kb(client, admin_headers, db_session):
    admin = db_session.scalar(select(User).where(User.email == "admin@enterprisemind.ai"))
    _make_viewer(db_session, admin)

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "viewer1@enterprisemind.ai", "password": "Viewer@123"},
    )
    assert login.status_code == 200, login.text
    viewer_headers = {"Authorization": f"Bearer {login.json()['data']['token']['access_token']}"}

    resp = client.post("/api/v1/knowledge-bases", json={"name": "越权库"}, headers=viewer_headers)
    assert resp.status_code == 403
