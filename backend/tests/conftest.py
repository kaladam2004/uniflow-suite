import pytest
import pytest_asyncio
import httpx
from app.main import app
from app.core.db import engine
from app.core.cache import close_cache


@pytest_asyncio.fixture(autouse=True)
async def dispose_engine():
    yield
    await engine.dispose()
    await close_cache()


@pytest_asyncio.fixture
async def client():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest_asyncio.fixture
async def superadmin_token(client):
    r = await client.post("/api/v1/auth/login", json={
        "email": "superadmin@smartums.tj",
        "password": "Smart2026"
    })
    assert r.status_code == 200
    return r.json()["access_token"]


@pytest_asyncio.fixture
async def teacher_token(client):
    r = await client.post("/api/v1/auth/login", json={
        "email": "teacher1@smartums.tj",
        "password": "Smart2026"
    })
    assert r.status_code == 200
    return r.json()["access_token"]


@pytest_asyncio.fixture
async def student_token(client):
    r = await client.post("/api/v1/auth/login", json={
        "email": "student1@smartums.tj",
        "password": "Smart2026"
    })
    assert r.status_code == 200
    return r.json()["access_token"]
