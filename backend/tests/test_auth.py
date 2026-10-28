import pytest


@pytest.mark.asyncio
async def test_login_success(client):
    r = await client.post("/api/v1/auth/login", json={
        "email": "superadmin@smartums.tj",
        "password": "Smart2026"
    })
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"
    assert data["active_role"] == "super_admin"
    assert any(r["role"] == "super_admin" for r in data["roles"])


@pytest.mark.asyncio
async def test_login_invalid_password(client):
    r = await client.post("/api/v1/auth/login", json={
        "email": "superadmin@smartums.tj",
        "password": "WrongPassword123"
    })
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "INVALID_CREDENTIALS"


@pytest.mark.asyncio
async def test_get_me(client, superadmin_token):
    r = await client.get("/api/v1/auth/me", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })
    assert r.status_code == 200
    data = r.json()
    assert data["user"]["email"] == "superadmin@smartums.tj"
    assert any(r["role"] == "super_admin" for r in data["roles"])


@pytest.mark.asyncio
async def test_token_refresh(client):
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "student1@smartums.tj",
        "password": "Smart2026"
    })
    refresh_token = login_res.json()["refresh_token"]

    r = await client.post("/api/v1/auth/refresh", json={
        "refresh_token": refresh_token
    })
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert "refresh_token" in data
