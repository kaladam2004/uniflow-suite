"""Keyset-paginated extraction of attendance (offset pagination was timing out
on this table — likely large + RLS cost compounding with OFFSET). Real data only."""
import json
import os
import subprocess
import time

ANON = os.environ["ANON"]
URL = os.environ["URL"]
JWT = os.environ["SJWT"]
OUT = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(OUT, exist_ok=True)

rows = []
last_id = "00000000-0000-0000-0000-000000000000"
page_size = 500
for page in range(400):
    url = (f"{URL}/rest/v1/attendance?select=id,student_id,status"
           f"&id=gt.{last_id}&order=id.asc&limit={page_size}")
    cmd = ["curl", "-s", "--max-time", "20", url,
           "-H", f"apikey: {ANON}", "-H", f"Authorization: Bearer {JWT}"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    try:
        batch = json.loads(res.stdout)
    except json.JSONDecodeError:
        print(f"decode error at page {page}: {res.stdout[:200]}")
        break
    if not isinstance(batch, list) or not batch:
        print(f"stop at page {page}: {res.stdout[:200] if not isinstance(batch, list) else 'empty'}")
        break
    rows.extend(batch)
    last_id = batch[-1]["id"]
    print(f"page={page} got={len(batch)} total={len(rows)} last_id={last_id}")
    if len(batch) < page_size:
        break
    time.sleep(0.1)

json.dump(rows, open(f"{OUT}/attendance.json", "w"))
print("done. total attendance rows:", len(rows))
