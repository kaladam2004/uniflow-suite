import pytest
from app.schedule.service import room_type_match


def test_room_type_matching_rules():
    # Lecture must be in lecture room
    assert room_type_match("lecture", "lecture") is True
    assert room_type_match("laboratory", "lecture") is False

    # Lab must be in laboratory or computer room
    assert room_type_match("laboratory", "lab") is True
    assert room_type_match("computer", "lab") is True
    assert room_type_match("lecture", "lab") is False

    # Seminar can be in seminar or lecture room
    assert room_type_match("seminar", "seminar") is True
    assert room_type_match("lecture", "seminar") is True


@pytest.mark.asyncio
async def test_schedule_conflicts_endpoint(client, superadmin_token):
    faculties = (await client.get("/api/v1/academic/faculties", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })).json()
    faculty_id = faculties[0]["id"]
    sem_id = "6c04d550-36ef-4f70-b8d9-912c715bbe2a"

    r = await client.post("/api/v1/schedule/conflicts", headers={
        "Authorization": f"Bearer {superadmin_token}"
    }, json={
        "faculty_id": faculty_id,
        "semester_id": sem_id,
    })
    assert r.status_code == 200
    data = r.json()
    assert "conflicts" in data
    assert "summary" in data
    assert "hard" in data["summary"]
    assert "warning" in data["summary"]


@pytest.mark.asyncio
async def test_schedule_readiness_endpoint(client, superadmin_token):
    faculties = (await client.get("/api/v1/academic/faculties", headers={
        "Authorization": f"Bearer {superadmin_token}"
    })).json()
    faculty_id = faculties[0]["id"]
    sem_id = "6c04d550-36ef-4f70-b8d9-912c715bbe2a"

    r = await client.post("/api/v1/schedule/readiness", headers={
        "Authorization": f"Bearer {superadmin_token}"
    }, json={
        "faculty_id": faculty_id,
        "semester_id": sem_id,
    })
    assert r.status_code == 200
    data = r.json()
    assert "groups" in data
    assert "teacher_workload" in data
    assert "teachers_without_availability" in data
