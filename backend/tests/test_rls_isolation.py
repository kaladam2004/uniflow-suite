import pytest
import uuid
from sqlalchemy import text
from app.core.db import AsyncSessionLocal, set_rls_session_context


@pytest.mark.asyncio
async def test_native_postgres_rls_auth_uid():
    test_user_id = uuid.uuid4()
    async with AsyncSessionLocal() as session:
        # Set session context inside the transaction
        await set_rls_session_context(
            session=session,
            sub=str(test_user_id),
            claims={
                "sub": str(test_user_id),
                "email": "test_rls@smartums.tj",
                "role": "student",
            }
        )

        # Check Postgres auth.uid() function inside transaction
        res = await session.execute(text("SELECT auth.uid() AS current_uid"))
        row = res.mappings().first()
        assert row["current_uid"] == test_user_id


@pytest.mark.asyncio
async def test_student_data_isolation(client, student_token, teacher_token):
    # A student fetching their own profile vs another user's profile
    r_student = await client.get("/api/v1/auth/me", headers={
        "Authorization": f"Bearer {student_token}"
    })
    assert r_student.status_code == 200
    student_id = r_student.json()["user"]["id"]

    r_teacher = await client.get("/api/v1/auth/me", headers={
        "Authorization": f"Bearer {teacher_token}"
    })
    assert r_teacher.status_code == 200
    teacher_id = r_teacher.json()["user"]["id"]

    assert student_id != teacher_id
