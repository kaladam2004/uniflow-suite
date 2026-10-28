import pytest
from uuid import uuid4


@pytest.mark.asyncio
async def test_notifications_endpoints(client, student_token):
    # 1. Fetch unread count
    r = await client.get("/api/v1/notifications/unread-count", headers={
        "Authorization": f"Bearer {student_token}"
    })
    assert r.status_code == 200
    assert "unread_count" in r.json()

    # 2. List notifications
    r = await client.get("/api/v1/notifications", headers={
        "Authorization": f"Bearer {student_token}"
    })
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_student_intake_flow(client, superadmin_token):
    # 1. Get faculty and group
    facs = (await client.get("/api/v1/academic/faculties", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })).json()
    groups = (await client.get("/api/v1/academic/groups", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })).json()

    assert len(facs) > 0
    assert len(groups) > 0

    # 2. Registrar creates intake QR token
    r_create = await client.post("/api/v1/student-intake/create", headers={
        "Authorization": f"Bearer {superadmin_token}"
    }, json={
        "faculty_id": facs[0]["id"],
        "group_id": groups[0]["id"],
        "course": 1,
        "admission_year": 2026,
        "study_form": "full_time",
        "funding_type": "budget",
        "education_level": "bachelor",
    })
    assert r_create.status_code == 201
    intake_data = r_create.json()
    token = intake_data["token"]
    assert "student_id_number" in intake_data

    # 3. Public student loads context via QR token
    r_ctx = await client.get(f"/api/v1/student-intake/context?token={token}")
    assert r_ctx.status_code == 200
    ctx_data = r_ctx.json()
    assert ctx_data["course"] == 1
    assert ctx_data["admission_year"] == 2026
    assert ctx_data["faculty_name"] is not None

    # 4. Public student submits intake form
    r_sub = await client.post("/api/v1/student-intake/submit", json={
        "token": token,
        "first_name": "Тест",
        "last_name": "Донишҷӯ",
        "email": f"test_intake_{uuid4().hex[:6]}@smartums.tj",
        "phone": "+992900000001",
        "citizenship": "TJ",
        "social_category": "none",
    })
    assert r_sub.status_code == 200
    assert r_sub.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_reports_exports_jobs(client, superadmin_token):
    # 1. Trigger export job
    r_job = await client.post("/api/v1/reports-exports/jobs", headers={
        "Authorization": f"Bearer {superadmin_token}"
    }, json={
        "dataset_keys": ["faculties"],
        "format": "json"
    })
    assert r_job.status_code == 201
    job_data = r_job.json()
    assert job_data["status"] == "completed"
    assert job_data["row_count"] > 0

    # 2. List export jobs
    r_list = await client.get("/api/v1/reports-exports/jobs", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })
    assert r_list.status_code == 200
    assert len(r_list.json()) > 0
