import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.db.session as session_module
from app.core.config import get_settings
from app.db.base import Base
from app.db.seed import seed_default
from app.db.session import get_db
from app.main import app


@pytest.fixture()
def local_storage(monkeypatch):
    monkeypatch.setattr(get_settings(), "storage_backend", "local")


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = TestingSessionLocal()
    seed_default(session)
    session_module.SessionLocal = TestingSessionLocal
    try:
        yield session
    finally:
        session.close()
        session_module.SessionLocal = None
        engine.dispose()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def admin_headers(client):
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@enterprisemind.ai", "password": "Admin@123"},
    )
    assert resp.status_code == 200
    token = resp.json()["data"]["token"]["access_token"]
    return {"Authorization": f"Bearer {token}"}
