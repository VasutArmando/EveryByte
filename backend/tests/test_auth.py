from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends

from app.core.config import settings
from app.core.security import get_current_admin
from app.main import app
from database.models import Role, User
from database.security import hash_password as legacy_hash

REG = {"email": "ana@example.com", "password": "parola1234", "full_name": "Ana Pop"}


# ------------------------------------------------------------- register
def test_register_creates_client_and_returns_token(client, db_session):
    r = client.post("/auth/register", json=REG)
    assert r.status_code == 201
    body = r.json()
    assert body["token_type"] == "bearer" and body["access_token"]
    assert set(body["user"]) == {"id", "email", "full_name", "role"}
    assert body["user"]["role"] == "client" and body["user"]["full_name"] == "Ana Pop"
    stored = db_session.query(User).one()
    assert stored.password_hash.startswith("$argon2") and "parola1234" not in stored.password_hash


def test_register_duplicate_email_is_409_case_insensitive(client):
    assert client.post("/auth/register", json=REG).status_code == 201
    r = client.post("/auth/register", json={**REG, "email": "ANA@Example.com"})
    assert r.status_code == 409


def test_register_validation(client):
    assert client.post("/auth/register", json={**REG, "email": "nope"}).status_code == 422
    assert client.post("/auth/register", json={**REG, "password": "short"}).status_code == 422


def test_register_cannot_choose_role(client):
    r = client.post("/auth/register", json={**REG, "role": "admin"})
    assert r.status_code == 201 and r.json()["user"]["role"] == "client"


def test_register_full_name_optional(client):
    r = client.post("/auth/register", json={"email": "bob@example.com", "password": "parola1234"})
    assert r.status_code == 201 and r.json()["user"]["full_name"] == "bob"


# ---------------------------------------------------------------- login
def test_login_success_returns_valid_jwt_and_user(client):
    client.post("/auth/register", json=REG)
    r = client.post("/auth/login", json={"email": "ana@example.com", "password": "parola1234"})
    assert r.status_code == 200
    body = r.json()
    claims = jwt.decode(body["access_token"], settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    assert claims["sub"] == str(body["user"]["id"]) and claims["role"] == "client"
    assert body["user"] == {"id": body["user"]["id"], "email": "ana@example.com",
                            "full_name": "Ana Pop", "role": "client"}


def test_login_failures_are_401_with_same_message(client):
    client.post("/auth/register", json=REG)
    wrong_pw = client.post("/auth/login", json={"email": "ana@example.com", "password": "wrongpass"})
    no_user = client.post("/auth/login", json={"email": "ghost@example.com", "password": "parola1234"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()
    assert wrong_pw.headers["www-authenticate"] == "Bearer"


def test_inactive_user_cannot_login(client, make_user):
    make_user(is_active=False)
    r = client.post("/auth/login", json={"email": "user@example.com", "password": "parola1234"})
    assert r.status_code == 401


def test_legacy_scrypt_hash_logs_in_and_is_upgraded(client, db_session):
    db_session.add(User(email="seed@example.com", password_hash=legacy_hash("admin12345"),
                        full_name="Seeded", role=Role.ADMIN))
    db_session.commit()
    r = client.post("/auth/login", json={"email": "seed@example.com", "password": "admin12345"})
    assert r.status_code == 200 and r.json()["user"]["role"] == "admin"
    db_session.expire_all()
    assert db_session.query(User).one().password_hash.startswith("$argon2")
    assert client.post("/auth/login", json={"email": "seed@example.com", "password": "admin12345"}).status_code == 200


# ------------------------------------------------------------------- /me
def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_me_with_valid_token(client):
    token = client.post("/auth/register", json=REG).json()["access_token"]
    r = client.get("/auth/me", headers=_auth(token))
    assert r.status_code == 200 and r.json()["email"] == "ana@example.com"


def test_me_rejects_missing_garbage_and_expired_tokens(client, make_user):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers=_auth("garbage")).status_code == 401
    user = make_user()
    expired = jwt.encode({"sub": str(user.id), "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
                         settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    assert client.get("/auth/me", headers=_auth(expired)).status_code == 401
    forged = jwt.encode({"sub": str(user.id), "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
                        "some-other-secret-some-other-secret-123", algorithm="HS256")
    assert client.get("/auth/me", headers=_auth(forged)).status_code == 401


def test_token_for_deleted_user_is_rejected(client, db_session):
    token = client.post("/auth/register", json=REG).json()["access_token"]
    db_session.delete(db_session.query(User).one())
    db_session.commit()
    assert client.get("/auth/me", headers=_auth(token)).status_code == 401


# ------------------------------------------------------- admin dependency
@app.get("/_test/admin-only")
def _admin_only(admin: User = Depends(get_current_admin)):
    return {"email": admin.email}


def test_get_current_admin_403_for_client_200_for_admin(client, make_user):
    make_user("c@example.com", role=Role.CLIENT)
    make_user("a@example.com", role=Role.ADMIN)
    tok = lambda e: client.post("/auth/login", json={"email": e, "password": "parola1234"}).json()["access_token"]
    assert client.get("/_test/admin-only").status_code == 401
    assert client.get("/_test/admin-only", headers=_auth(tok("c@example.com"))).status_code == 403
    assert client.get("/_test/admin-only", headers=_auth(tok("a@example.com"))).status_code == 200


def test_swagger_documents_endpoints(client):
    assert client.get("/docs").status_code == 200
    paths = client.get("/openapi.json").json()["paths"]
    assert {"/auth/register", "/auth/login", "/auth/me"} <= set(paths)
