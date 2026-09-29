#!/usr/bin/env python3
"""
SMART UMS — build the database reconstruction package from repository sources.

Inputs (source of truth available in the repository):
  supabase/migrations/2026*.sql      — applied migration history (byte-copied, never edited)
  supabase/DATABASE_SCHEMA.json      — live-schema snapshot (tables/columns/enums/function names)
  /tmp/replay/out.txt, cmp.txt, dump.sql — produced by scripts/replay_local.sh

Outputs (database/):
  migrations/NNN_<original>.sql      — ordered copy, identical bytes
  functions/NNN_<name>.sql           — LAST definition of each public function found in migrations
  triggers.sql / policies.sql / indexes.sql — extracted from the local replay dump
  INVENTORY.md, REPLAY_REPORT.md
Nothing is invented: objects without a source definition are listed as NOT FOUND.
"""
import glob, json, os, re, shutil

ROOT = "/dev-server"
OUT = f"{ROOT}/database"
MIG = sorted(glob.glob(f"{ROOT}/supabase/migrations/2026*.sql"))

# ---- 1. migrations (byte-identical, numbered) ----
md = f"{OUT}/migrations"
shutil.rmtree(md, ignore_errors=True); os.makedirs(md)
for i, f in enumerate(MIG, 1):
    shutil.copyfile(f, f"{md}/{i:03d}_{os.path.basename(f)}")

# ---- replay results ----
fails = {}
out = open("/tmp/replay/out.txt").read().splitlines()
for j, l in enumerate(out):
    m = re.match(r"FAIL #(\d+) (\S+)", l)
    if m:
        err = next((x for x in out[j + 1:j + 12] if x.startswith("ERROR")), "ERROR: (see NOTICE output — failed inside DO block)")
        fails[int(m.group(1))] = err.replace("ERROR:", "").strip()

# ---- 2. functions: last CREATE [OR REPLACE] FUNCTION per name ----
fn_re = re.compile(r"CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?\"?(\w+)\"?\s*\(", re.I)
defs = {}
for i, f in enumerate(MIG, 1):
    t = open(f, encoding="utf-8").read()
    for m in fn_re.finditer(t):
        name = m.group(1)
        pre = t[max(0, m.start() - 40):m.start()]
        if re.search(r"(auth|storage|cron|net)\.\s*$", pre): continue
        rest = t[m.start():]
        # find body delimiter $tag$ ... $tag$ then terminating ;
        dm = re.search(r"AS\s+(\$\w*\$)", rest, re.I)
        if not dm: continue
        tag = dm.group(1)
        end = rest.find(tag, dm.end())
        if end < 0: continue
        semi = rest.find(";", end + len(tag))
        body = rest[: semi + 1] if semi >= 0 else rest[: end + len(tag)]
        defs.setdefault(name, []).append((i, os.path.basename(f), body))
fd = f"{OUT}/functions"
shutil.rmtree(fd, ignore_errors=True); os.makedirs(fd)
schema = json.load(open(f"{ROOT}/supabase/DATABASE_SCHEMA.json"))
live_fns = sorted(set(schema.get("function_names", [])))
all_names = sorted(set(defs) | set(live_fns))
fn_rows = []
n = 0
for name in sorted(defs, key=lambda k: (defs[k][-1][0], k)):
    n += 1
    i, src, body = defs[name][-1]
    sd = "SECURITY DEFINER" if re.search(r"security\s+definer", body, re.I) else "INVOKER"
    uid = "yes" if "auth.uid()" in body else "no"
    status = "OK" if i not in fails else f"SOURCE MIGRATION {i:03d} FAILS ON REPLAY"
    with open(f"{fd}/{n:03d}_{name}.sql", "w") as w:
        w.write(f"-- Function/RPC {n:03d}: public.{name}\n-- Source: migration {i:03d} ({src}) — last of {len(defs[name])} definition(s); copied verbatim\n-- {sd}; uses auth.uid(): {uid}\n\n{body}\n")
    fn_rows.append((n, name, f"{i:03d}", sd, uid, "yes" if name in live_fns else "no", status))
not_found = [x for x in live_fns if x not in defs]

# ---- 3. triggers / policies / indexes from replay dump ----
dump = open("/tmp/replay/dump.sql").read()
stmts = [s.strip() + ";" for s in re.split(r";\s*\n", dump) if s.strip()]
def pick(pat):
    return [re.sub(r"^(--.*\n)+", "", s).strip() for s in stmts if re.search(pat, re.sub(r"^(--.*\n)+", "", s).strip(), re.I)]
hdr = "-- Extracted from a full local replay of database/migrations (PostgreSQL 17 + pgvector + pg_cron).\n-- Reference only: migrations/ is the executable source. Objects from failed migrations are absent — see REPLAY_REPORT.md.\n\n"
trg = pick(r"^CREATE (CONSTRAINT )?TRIGGER"); pol = pick(r"^(CREATE POLICY|ALTER TABLE .* ENABLE ROW LEVEL SECURITY)"); idx = pick(r"^CREATE (UNIQUE )?INDEX")
fk = pick(r"FOREIGN KEY")
for fn, items in [("triggers.sql", trg), ("policies.sql", pol), ("indexes.sql", idx), ("foreign_keys.sql", fk)]:
    open(f"{OUT}/{fn}", "w").write(hdr + "\n\n".join(items) + "\n")

# ---- 4. reports ----
cmp = open("/tmp/replay/cmp.txt").read()
with open(f"{OUT}/REPLAY_REPORT.md", "w") as w:
    w.write("# Replay report — migrations 001 → %03d on an empty database\n\n" % len(MIG))
    w.write(f"- Migrations: **{len(MIG)}**, passed: **{len(MIG)-len(fails)}**, failed: **{len(fails)}**\n")
    w.write("- Each migration ran in its own transaction; a failed migration is fully rolled back.\n\n")
    w.write("## Failed migrations (verbatim error)\n\n| # | File | Error |\n|---|---|---|\n")
    for i in sorted(fails):
        w.write(f"| {i:03d} | `{os.path.basename(MIG[i-1])}` | {fails[i].replace('|','/')} |\n")
    w.write("\n## Replay vs live snapshot (`supabase/DATABASE_SCHEMA.json`)\n\n```text\n" + cmp + "```\n")
with open(f"{OUT}/INVENTORY.md", "w") as w:
    w.write("# Inventory\n\n")
    w.write(f"- Live snapshot: {schema.get('table_count')} tables, {len(schema.get('enums',{}))} enums, {len(live_fns)} functions, {schema.get('relationship_count')} FK relationships\n")
    w.write(f"- Local replay: {len(trg)} triggers, {len(pol)} policy/RLS statements, {len(idx)} indexes, {len(fk)} FK statements\n")
    w.write(f"- Functions with a source definition in migrations: {len(defs)}\n\n")
    w.write("## Functions / RPC (ordered by the migration that last defines them)\n\n| # | Function | Last defined in | Security | auth.uid() | In live snapshot | Status |\n|---|---|---|---|---|---|---|\n")
    for r in fn_rows: w.write("| %03d | `%s` | %s | %s | %s | %s | %s |\n" % r)
    w.write("\n## NOT FOUND — in live snapshot but no definition anywhere in the repository\n\n")
    w.write("\n".join(f"- `{x}` — NOT FOUND" for x in not_found) or "- none")
    w.write("\n\n## Enums (live snapshot)\n\n")
    for k, v in sorted(schema.get("enums", {}).items()): w.write(f"- `{k}`: {', '.join(v)}\n")
    w.write("\n## Tables (live snapshot)\n\n")
    T = schema["tables"]; names = sorted(T) if isinstance(T, dict) else sorted(x["name"] for x in T)
    w.write(", ".join(f"`{x}`" for x in names) + "\n")
print("migrations", len(MIG), "fails", len(fails), "functions", len(defs), "not_found", not_found)
