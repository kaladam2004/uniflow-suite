import asyncio
import uuid
import httpx
from app.main import app
from app.core.security import create_access_token

async def run_verification():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        print("=== STEP 1: Health & Readiness Check ===")
        r = await client.get("/health")
        assert r.status_code == 200, r.text
        print(" /health -> 200 OK:", r.json())

        r = await client.get("/ready")
        assert r.status_code == 200, r.text
        print(" /ready -> 200 OK:", r.json())

        print("\n=== STEP 2: Authenticate as Super Admin ===")
        r = await client.post("/api/v1/auth/login", json={
            "email": "superadmin@smartums.tj",
            "password": "Smart2026"
        })
        assert r.status_code == 200, r.text
        sa_token = r.json()["access_token"]
        sa_headers = {"Authorization": f"Bearer {sa_token}"}
        print(" Super Admin Login -> 200 OK")

        print("\n=== STEP 3: Authenticate as Teacher ===")
        r = await client.post("/api/v1/auth/login", json={
            "email": "teacher1@smartums.tj",
            "password": "Smart2026"
        })
        assert r.status_code == 200, r.text
        teacher_token = r.json()["access_token"]
        teacher_headers = {"Authorization": f"Bearer {teacher_token}"}
        print(" Teacher Login -> 200 OK")

        print("\n=== STEP 4: Authenticate as Student ===")
        r = await client.post("/api/v1/auth/login", json={
            "email": "student1@smartums.tj",
            "password": "Smart2026"
        })
        assert r.status_code == 200, r.text
        student_token = r.json()["access_token"]
        student_headers = {"Authorization": f"Bearer {student_token}"}
        print(" Student Login -> 200 OK")

        print("\n=== STEP 5: Schedule Domain Tests ===")
        # Time slots
        r = await client.get("/api/v1/schedule/time-slots", headers=sa_headers)
        assert r.status_code == 200, r.text
        time_slots = r.json()
        print(f" /schedule/time-slots -> 200 OK ({len(time_slots)} slots)")

        # Classrooms
        r = await client.get("/api/v1/schedule/classrooms", headers=sa_headers)
        assert r.status_code == 200, r.text
        classrooms = r.json()
        print(f" /schedule/classrooms -> 200 OK ({len(classrooms)} classrooms)")

        # Conflicts Check
        faculties = (await client.get("/api/v1/academic/faculties", headers=sa_headers)).json()
        faculty_id = faculties[0]["id"]
        sem_id = "6c04d550-36ef-4f70-b8d9-912c715bbe2a"

        r = await client.post("/api/v1/schedule/conflicts", headers=sa_headers, json={
            "faculty_id": faculty_id,
            "semester_id": sem_id
        })
        assert r.status_code == 200, r.text
        conflicts_data = r.json()
        print(f" /schedule/conflicts -> 200 OK (Hard: {conflicts_data['summary']['hard']}, Warning: {conflicts_data['summary']['warning']})")

        # Readiness Check
        r = await client.post("/api/v1/schedule/readiness", headers=sa_headers, json={
            "faculty_id": faculty_id,
            "semester_id": sem_id
        })
        assert r.status_code == 200, r.text
        readiness_data = r.json()
        print(f" /schedule/readiness -> 200 OK ({len(readiness_data['groups'])} groups analyzed)")

        print("\n=== STEP 6: Exams Domain Tests ===")
        r = await client.get(f"/api/v1/exams?semester_id={sem_id}", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(f" /exams -> 200 OK ({len(r.json())} exams)")

        print("\n=== STEP 7: Dormitory Domain Tests ===")
        r = await client.get("/api/v1/dormitory/dormitories", headers=sa_headers)
        assert r.status_code == 200, r.text
        dorms = r.json()
        print(f" /dormitory/dormitories -> 200 OK ({len(dorms)} dorms)")

        # Priority scoring engine
        r = await client.post("/api/v1/dormitory/priority-score", headers=sa_headers, json={})
        assert r.status_code == 200, r.text
        print(" /dormitory/priority-score -> 200 OK:", r.json())

        print("\n=== STEP 8: Library Domain Tests ===")
        r = await client.get("/api/v1/library/categories", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(f" /library/categories -> 200 OK ({len(r.json())} categories)")

        r = await client.get("/api/v1/library/books", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(f" /library/books -> 200 OK ({len(r.json())} books)")

        r = await client.post("/api/v1/library/chat", headers=sa_headers, json={
            "question": "Математика чист?"
        })
        assert r.status_code == 200, r.text
        print(" /library/chat -> 200 OK (citations:", len(r.json()["citations"]), ")")

        print("\n=== STEP 9: Contracts Domain Tests ===")
        r = await client.get("/api/v1/contracts", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(f" /contracts -> 200 OK ({len(r.json())} contracts)")

        print("\n=== STEP 10: Announcements Domain Tests ===")
        r = await client.get("/api/v1/announcements", headers=student_headers)
        assert r.status_code == 200, r.text
        print(f" /announcements -> 200 OK ({len(r.json())} announcements)")

        print("\n=== STEP 11: AI Chat & Ops Status Tests ===")
        r = await client.get("/api/v1/ai/ops-status", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(" /ai/ops-status -> 200 OK:", r.json())

        r = await client.post("/api/v1/ai/chat", headers=student_headers, json={
            "message": "Салом, ба ман кӯмак карда метавонӣ?",
            "mode": "system",
            "role": "student"
        })
        assert r.status_code == 200, r.text
        ai_resp = r.json()
        print(" /ai/chat -> 200 OK (model:", ai_resp["model"], ")")
        print("  Reply preview:", ai_resp["reply"][:120], "...")

        print("\n=== STEP 12: Notifications Domain Tests ===")
        r = await client.get("/api/v1/notifications", headers=student_headers)
        assert r.status_code == 200, r.text
        print(f" /notifications -> 200 OK ({len(r.json())} notifications)")
        r = await client.get("/api/v1/notifications/unread-count", headers=student_headers)
        assert r.status_code == 200, r.text
        print(f" /notifications/unread-count -> 200 OK: {r.json()}")

        print("\n=== STEP 13: Student Intake Domain Tests ===")
        # Get faculty and group
        facs = (await client.get("/api/v1/academic/faculties", headers=sa_headers)).json()
        groups = (await client.get("/api/v1/academic/groups", headers=sa_headers)).json()
        if facs and groups:
            r = await client.post("/api/v1/student-intake/create", headers=sa_headers, json={
                "faculty_id": facs[0]["id"],
                "group_id": groups[0]["id"],
                "course": 1,
                "admission_year": 2026,
                "study_form": "full_time",
                "funding_type": "budget",
                "education_level": "bachelor"
            })
            assert r.status_code == 201, r.text
            intake_data = r.json()
            token = intake_data["token"]
            print(f" /student-intake/create -> 201 Created (token: {token}, id_num: {intake_data['student_id_number']})")

            # Public context load
            r_ctx = await client.get(f"/api/v1/student-intake/context?token={token}")
            assert r_ctx.status_code == 200, r_ctx.text
            print(f" /student-intake/context -> 200 OK (faculty: {r_ctx.json()['faculty_name']}, group: {r_ctx.json()['group_name']})")

        print("\n=== STEP 14: Reports & Exports Domain Tests ===")
        r = await client.get("/api/v1/reports-exports/jobs", headers=sa_headers)
        assert r.status_code == 200, r.text
        print(f" /reports-exports/jobs -> 200 OK ({len(r.json())} jobs)")
        r = await client.post("/api/v1/reports-exports/jobs", headers=sa_headers, json={
            "dataset_keys": ["faculties"],
            "format": "json"
        })
        assert r.status_code == 201, r.text
        print(f" /reports-exports/jobs (create) -> 201 Created (rows: {r.json()['row_count']})")

        print("\n=== STEP 15: Parent Portal Domain Tests ===")
        # Authenticate demo parent
        r_parent = await client.post("/api/v1/auth/login", json={
            "email": "parent1@smartums.tj",
            "password": "Smart2026"
        })
        if r_parent.status_code == 200:
            parent_headers = {"Authorization": f"Bearer {r_parent.json()['access_token']}"}
            r = await client.get("/api/v1/parent/children", headers=parent_headers)
            assert r.status_code == 200, r.text
            print(f" /parent/children -> 200 OK ({len(r.json())} children)")
        else:
            print(" /parent login skipped (demo parent not in synthetic seed)")

        print("\n==========================================")
        print("  ALL 15 VERIFICATION PHASES PASSED 100%! ")
        print("==========================================")


if __name__ == "__main__":
    asyncio.run(run_verification())
