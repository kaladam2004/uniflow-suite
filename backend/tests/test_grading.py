import pytest
import uuid
from app.ratings.service import compute_final_score, grade_scale_conversion


def test_grading_formula_perfect_scores():
    # R1 = 100, R2 = 100, E = 100 -> ((200)/4 - 1) + (50 + 1) = 49 + 51 = 100.0
    final = compute_final_score(100.0, 100.0, 100.0)
    assert final == 100.0
    letter, gpa, num, verbal = grade_scale_conversion(final)
    assert letter == "A"
    assert gpa == 4.0
    assert verbal == "Аъло"


def test_grading_formula_typical_b():
    # R1 = 75, R2 = 75, E = 75 -> ((150)/4 - 1) + (37.5 + 1) = 36.5 + 38.5 = 75.0
    final = compute_final_score(75.0, 75.0, 75.0)
    assert final == 75.0
    letter, gpa, num, verbal = grade_scale_conversion(final)
    assert letter == "B"
    assert gpa == 3.0
    assert verbal == "Хуб"


def test_grading_formula_passing_threshold():
    # Final = 50.0 -> passing D
    final = compute_final_score(50.0, 50.0, 50.0)
    assert final == 50.0
    letter, gpa, num, verbal = grade_scale_conversion(final)
    assert letter == "D"
    assert gpa == 1.0


def test_grading_formula_failing_f():
    # Final < 50.0 -> F (Ғайриқаноатбахш)
    final = compute_final_score(40.0, 40.0, 40.0)
    assert final < 50.0
    letter, gpa, num, verbal = grade_scale_conversion(final)
    assert letter == "F"
    assert gpa == 0.0
    assert verbal == "Ғайриқаноатбахш"


@pytest.mark.asyncio
async def test_calculate_final_api_endpoint(client, teacher_token):
    # Fetch student, subject, semester from db
    subjects = (await client.get("/api/v1/academic/subjects", headers={
        "Authorization": f"Bearer {teacher_token}"
    })).json()
    subj_id = subjects[0]["id"]
    sem_id = "6c04d550-36ef-4f70-b8d9-912c715bbe2a"

    # Fetch demo student
    students = (await client.get("/api/v1/registrar/students", headers={
        "Authorization": f"Bearer {teacher_token}"
    })).json()
    stud_id = students["items"][0]["id"]

    r = await client.post("/api/v1/ratings/calculate-final", headers={
        "Authorization": f"Bearer {teacher_token}"
    }, json={
        "student_id": stud_id,
        "subject_id": subj_id,
        "semester_id": sem_id,
        "r1_score": 85.0,
        "r2_score": 85.0,
        "exam_score": 90.0,
    })
    assert r.status_code == 200
    data = r.json()
    assert data["final_score"] == 87.5
    assert data["letter_grade"] == "A-"
    assert data["verbal_label"] == "Аъло"
    assert data["is_passed"] is True
