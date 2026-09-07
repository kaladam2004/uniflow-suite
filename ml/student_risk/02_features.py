"""
Feature engineering for the student-risk model.
Input: raw real data extracted from live Smart UMS (./data/*.json).
Output: ./data/dataset.csv — one row per student, real features + real label.

Label: y = 1 if students.status == 'expelled' else 0 (763 active / 89 expelled,
both real outcomes recorded in production — not synthetic).

No leakage: every feature is derived purely from the student's own academic
history (grades, attendance, homework, semester count) — nothing derived
from or correlated with the `status` field itself, and no field that only
exists *because* a student was expelled (e.g. no expulsion-date/reason field
is used).
"""
import json
import os
from collections import defaultdict

BASE = os.path.dirname(__file__)
DATA = os.path.join(BASE, "data")


def load(name):
    return json.load(open(os.path.join(DATA, name)))


students = load("students.json")
final_results = load("final_results.json")
homework = load("homework_submissions.json")
attendance = load("attendance.json")
semesters = load("semesters.json")

sem_order = {s["id"]: s["start_date"] for s in semesters}

# ---- aggregate per student ----
fr_by_student = defaultdict(list)
for r in final_results:
    fr_by_student[r["student_id"]].append(r)

hw_by_student = defaultdict(list)
for h in homework:
    hw_by_student[h["student_id"]].append(h)

att_by_student = defaultdict(list)
for a in attendance:
    att_by_student[a["student_id"]].append(a)

rows = []
for s in students:
    sid = s["id"]
    grades = fr_by_student.get(sid, [])
    hws = hw_by_student.get(sid, [])
    atts = att_by_student.get(sid, [])

    n_grades = len(grades)
    n_semesters = len({g["semester_id"] for g in grades})

    if n_grades > 0:
        avg_final_score = sum(g["final_score"] for g in grades if g["final_score"] is not None) / n_grades
        pass_flags = [g["is_passed"] for g in grades if g["is_passed"] is not None]
        pass_rate = sum(pass_flags) / len(pass_flags) if pass_flags else None
        failed_count = sum(1 for f in pass_flags if not f)
        avg_r1 = sum(g["r1_score"] for g in grades if g["r1_score"] is not None) / max(1, sum(1 for g in grades if g["r1_score"] is not None))
        avg_r2 = sum(g["r2_score"] for g in grades if g["r2_score"] is not None) / max(1, sum(1 for g in grades if g["r2_score"] is not None))
        avg_exam = sum(g["exam_score"] for g in grades if g["exam_score"] is not None) / max(1, sum(1 for g in grades if g["exam_score"] is not None))

        # academic trend: compare avg final_score of the earliest vs latest
        # semester the student has records in (chronological by start_date)
        by_sem = defaultdict(list)
        for g in grades:
            by_sem[g["semester_id"]].append(g["final_score"])
        sem_ids_sorted = sorted(by_sem.keys(), key=lambda sid_: sem_order.get(sid_, ""))
        if len(sem_ids_sorted) >= 2:
            first_avg = sum(x for x in by_sem[sem_ids_sorted[0]] if x is not None) / max(1, len(by_sem[sem_ids_sorted[0]]))
            last_avg = sum(x for x in by_sem[sem_ids_sorted[-1]] if x is not None) / max(1, len(by_sem[sem_ids_sorted[-1]]))
            grade_trend = last_avg - first_avg
        else:
            grade_trend = 0.0
    else:
        avg_final_score = None
        pass_rate = None
        failed_count = 0
        avg_r1 = avg_r2 = avg_exam = None
        grade_trend = 0.0

    n_hw = len(hws)
    graded_hw = [h for h in hws if h.get("status") == "graded" and h.get("score") is not None]
    hw_avg_score = sum(h["score"] for h in graded_hw) / len(graded_hw) if graded_hw else None
    hw_completion_rate = len(graded_hw) / n_hw if n_hw > 0 else None

    n_att = len(atts)
    present = sum(1 for a in atts if a["status"] == "present")
    attendance_rate = present / n_att if n_att > 0 else None

    rows.append({
        "student_id": sid,
        "status": s["status"],
        "course": s.get("course"),
        "n_grades": n_grades,
        "n_semesters_recorded": n_semesters,
        "avg_final_score": avg_final_score,
        "pass_rate": pass_rate,
        "failed_subjects_count": failed_count,
        "avg_r1_score": avg_r1,
        "avg_r2_score": avg_r2,
        "avg_exam_score": avg_exam,
        "grade_trend": grade_trend,
        "n_homework": n_hw,
        "homework_avg_score": hw_avg_score,
        "homework_completion_rate": hw_completion_rate,
        "n_attendance_records": n_att,
        "attendance_rate": attendance_rate,
    })

import csv
fieldnames = list(rows[0].keys())
with open(os.path.join(DATA, "dataset.csv"), "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fieldnames)
    w.writeheader()
    w.writerows(rows)

print("total students:", len(rows))
n_with_grades = sum(1 for r in rows if r["n_grades"] > 0)
n_with_att = sum(1 for r in rows if r["n_attendance_records"] > 0)
n_with_hw = sum(1 for r in rows if r["n_homework"] > 0)
print("students with >=1 real grade record:", n_with_grades)
print("students with >=1 real attendance record:", n_with_att)
print("students with >=1 real homework record:", n_with_hw)
from collections import Counter
print("status distribution:", Counter(r["status"] for r in rows))
