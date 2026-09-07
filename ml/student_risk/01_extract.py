"""
Real data extraction for the student-risk ML pipeline.
Pulls from the live Smart UMS Supabase project via PostgREST (super_admin JWT).
Every row here is real production data — no synthetic rows are mixed in at
this stage. Output: raw JSON files under ./data/.
"""
import json
import os
import subprocess
import time

ANON = os.environ["ANON"]
URL = os.environ["URL"]
JWT = os.environ["SJWT"]

HEADERS = {"apikey": ANON, "Authorization": f"Bearer {JWT}"}
OUT = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(OUT, exist_ok=True)


def fetch_paged(table, select, extra="", page_size=1000, max_pages=200):
    rows = []
    offset = 0
    for _ in range(max_pages):
        url = f"{URL}/rest/v1/{table}?select={select}{extra}&limit={page_size}&offset={offset}"
        cmd = ["curl", "-s", "--max-time", "30", url,
               "-H", f"apikey: {ANON}", "-H", f"Authorization: Bearer {JWT}"]
        res = subprocess.run(cmd, capture_output=True, text=True)
        try:
            batch = json.loads(res.stdout)
        except json.JSONDecodeError:
            print(f"  [{table}] decode error at offset {offset}: {res.stdout[:200]}")
            break
        if not isinstance(batch, list):
            print(f"  [{table}] non-list response at offset {offset}: {res.stdout[:200]}")
            break
        rows.extend(batch)
        print(f"  [{table}] offset={offset} got={len(batch)} total={len(rows)}")
        if len(batch) < page_size:
            break
        offset += page_size
        time.sleep(0.15)
    return rows


if __name__ == "__main__":
    print("students...")
    students = fetch_paged("students", "id,user_id,status,course,admission_year,group_id,faculty_id,department_id")
    json.dump(students, open(f"{OUT}/students.json", "w"))

    print("final_results...")
    final_results = fetch_paged(
        "final_results",
        "id,student_id,subject_id,semester_id,r1_score,r2_score,exam_score,final_score,is_passed,numeric_grade",
    )
    json.dump(final_results, open(f"{OUT}/final_results.json", "w"))

    print("homework_submissions...")
    hw = fetch_paged("homework_submissions", "id,student_id,status,score,submitted_at")
    json.dump(hw, open(f"{OUT}/homework_submissions.json", "w"))

    print("semesters...")
    semesters = fetch_paged("semesters", "id,type,academic_year_id,is_current,start_date,end_date")
    json.dump(semesters, open(f"{OUT}/semesters.json", "w"))

    print("done.")
    print("students:", len(students), "final_results:", len(final_results),
          "homework_submissions:", len(hw), "semesters:", len(semesters))
