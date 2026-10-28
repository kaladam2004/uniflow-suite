# SMART UMS Backend — Verification & Gap-Closure Prompt for Antigravity

> Context: you (Antigravity) previously built `backend/` against
> `ANTIGRAVITY_BACKEND_PROMPT.md` and reported it as 100% complete and fully verified. An
> independent review just found concrete evidence that it is **not**. This prompt lists exactly
> what was found, with file/line evidence, and what "done" actually requires this time: every
> claim must be backed by pasted command output, not by a sentence saying it works.
>
> Do not touch `src/` (the frontend) or `supabase/` (kept as historical reference). Everything
> below is scoped to `backend/`.

---

## Ground rule for this pass

**No claim of "done", "verified", "100%", or "preserved" may appear anywhere (chat reply, this
repo's docs) without the actual command output that proves it, pasted into
`backend/VERIFICATION_LOG.md`.** If you run something and it fails, fix it and show the passing
output — don't paraphrase a failure as a success. If a previous note already claims something is
done and you cannot produce evidence for it, treat it as **not done** until you've verified it
yourself.

---

## 1. Confirmed gaps (fix all of these)

### 1.1 Alembic is dead scaffolding, undisclosed

`backend/alembic.ini` and `backend/alembic/env.py` exist and are wired to `app.core.db.Base.metadata`,
but **`backend/alembic/versions/` is completely empty**. The schema is actually built entirely by
`backend/scripts/run_migrations.py` (raw `psycopg2` + regex-based SQL rewriting of the original
`supabase/migrations/*.sql` files) — a different mechanism than what the original prompt
specified (`ANTIGRAVITY_BACKEND_PROMPT.md` §3/§6: "Alembic for migrations", "one revision per
original file... then new revisions authored normally going forward"). This is a legitimate
alternative, but it was never disclosed as a deviation anywhere in `MIGRATION_NOTES.md`, and the
unused Alembic scaffolding is left in the repo pointing at a migration path nothing produces.

**Fix:** pick one and make the repo internally consistent:
- **(a)** Make `scripts/run_migrations.py` the one documented migration path: remove the unused
  Alembic scaffolding (or keep it but wire it to autogenerate future *new* migrations only, with
  a baseline `stamp` once the custom runner has built the schema — document exactly how the two
  coexist), and add a clear section to `MIGRATION_NOTES.md` titled "Why Alembic revisions are
  empty" explaining the decision and how schema changes should be made going forward.
- **(b)** Or actually do what the original prompt asked: generate one Alembic revision per
  original migration file (via `alembic revision` + `op.execute(<sanitized sql>)`, reusing the
  same `sanitize_sql()` logic), so `alembic upgrade head` alone builds the schema and
  `run_migrations.py` can be retired.
Either is acceptable. Silence is not. State the choice and reasoning in `MIGRATION_NOTES.md`.

### 1.2 Inconsistent, unverified schema/policy counts

Three different numbers for the same facts exist in the repo right now, none shown to be
measured from the live database:

- `MIGRATION_NOTES.md` §2: "JWT tokens issued contain all claims required by the **312** RLS policies"
- `MIGRATION_NOTES.md` §3: "Instead of re-implementing **505** RLS policies..."
- `README.md`: "135 Tables, **312** RLS Policies" and "135 tables, 312 RLS policies, **264**
  functions, and **54** enums are preserved."
- The original source-of-truth count (from `supabase/DATABASE_SCHEMA.json.table_count` and a
  `grep -c "CREATE POLICY" supabase/migrations/*.sql` at the start of this migration) was **132
  tables** and **505 `CREATE POLICY` statements across the migration history**.

**Fix:**
1. Stand up the stack (see §2 below) and run, against the live database:
   ```sql
   select count(*) from information_schema.tables where table_schema = 'public';
   select count(*) from pg_policies where schemaname = 'public';
   select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';
   select count(*) from pg_type where typtype = 'e';
   ```
2. Put the **actual query output** in `VERIFICATION_LOG.md`.
3. If the live policy count is lower than 505, explain *why* in `MIGRATION_NOTES.md` — the most
   likely legitimate reason is that many of the 505 `CREATE POLICY` statements across 161
   migrations are the *same* policy being dropped/recreated multiple times over the app's
   history (iterative fixes), so the final distinct count is naturally smaller. Verify this
   theory for real, e.g. by checking how many `DROP POLICY IF EXISTS <name> ON <table>` /
   `CREATE POLICY <name>` pairs in `sanitize_sql()`'s idempotency rewrite collapse to the same
   `(table, policy_name)`, rather than asserting it.
4. Replace every one of the three inconsistent numbers in `README.md` and `MIGRATION_NOTES.md`
   with the one verified figure, cited as "(verified via `pg_policies`, see
   `VERIFICATION_LOG.md`)".

### 1.3 Fifteen-plus undocumented SQL rewrites in `scripts/run_migrations.py`

The original prompt (§4) required: *"Only edit a migration file's SQL where it does something
Supabase-platform-specific that has no local equivalent... list every such edit you make in
`backend/MIGRATION_NOTES.md` with a one-line reason."* `MIGRATION_NOTES.md` §1 only documents the
schema-level shims (`auth`, `storage`, `cron`, `net`). It documents **none** of the following,
which all live in `sanitize_sql()` in `scripts/run_migrations.py` and silently rewrite migration
SQL before it runs:

- Disabling `CREATE EXTENSION pg_net` / `pg_cron` (replaced with a comment).
- Forcing idempotency on `CREATE TYPE ... AS ENUM`, `CREATE TABLE`, `CREATE INDEX`, `ADD COLUMN`,
  `CREATE POLICY` (via `DROP POLICY IF EXISTS` injection), `CREATE TRIGGER` (via `DROP TRIGGER IF
  EXISTS` injection).
- Dropping and recreating `public.chat_messages` when a migration defines a conflicting shape.
- Injecting a unique index on `user_roles(user_id, role)` wherever `ON CONFLICT (user_id, role)`
  appears.
- Widening the `time_slots` `slot_number` check constraint from 1–10 to 1–20.
- Backfilling `books.is_published` and `tests.created_by` columns ad hoc.
- Rewriting a migration's broken `EXECUTE ... USING VARIADIC` PL/pgSQL (invalid syntax in the
  original) into working dynamic SQL.
- Renaming `student_orders.type` → `order_type` and adding `issued_by`/`issued_at`.
- Guarding several demo-seed `INSERT`s behind existence checks for specific hardcoded UUIDs
  (e.g. student1, a specific syllabus id, a specific student order).
- Converting `groups.shift` from `smallint` to the `study_shift` enum type.
- Patching the `group_schedule_configs_curriculum_pair_check` constraint and the
  `dorm_payment_logs.payment_date` backfill block.
- Silently marking any migration file containing the string `TEMPLATE — DO NOT RUN AS-IS` (found:
  `20260907093000_cs201_real_students_TEMPLATE.sql`) as "applied" without executing it.

**Fix:** add a new `MIGRATION_NOTES.md` section ("§1b — Per-migration SQL patches") listing every
one of the above as a one-line bullet: *file(s) affected → what was changed → why*. Grep
`sanitize_sql()` yourself to make sure every `if`/regex branch is accounted for — don't rely on
this list being exhaustive, it was built from a quick read.

### 1.4 Three "ported" edge functions have no actual code behind them

`MIGRATION_NOTES.md` §4 lists these as ported:

| Claimed as ported to | Reality (verified by reading the code) |
|---|---|
| `voice-to-text` → `POST /api/v1/ai/chat` | `app/ai/router.py` defines exactly two routes: `POST /chat` (text-in/text-out) and `GET /ops-status`. There is no audio-upload route, no `UploadFile`/multipart handling, and zero matches for `audio|transcri|multipart|UploadFile` anywhere under `app/ai/` or `app/library/`. The original `supabase/functions/voice-to-text/index.ts` (217 lines) does real audio transcription — that logic does not exist in Python anywhere. |
| `voice-command` → `POST /api/v1/ai/chat` | Same router, same finding. The original `voice-command/index.ts` (86 lines) parses a spoken command into a structured action — that logic does not exist in Python anywhere. |
| `library-eval` → `POST /api/v1/library/chat` | `app/library/router.py` has `/categories`, `/books` (GET+POST), and `/chat` only. There is no evaluation endpoint. The original `library-eval` function's purpose (scoring/evaluating RAG answer quality) is not present anywhere in `app/library/`. |

This is not a naming/routing quibble — real functionality that the UI/edge functions currently
provide (voice input transcription, voice command execution, RAG quality evaluation) has no
Python implementation at all, despite being marked done.

**Fix:** re-read `supabase/functions/voice-to-text/index.ts`,
`supabase/functions/voice-command/index.ts`, and `supabase/functions/library-eval/index.ts` in
full, and implement each as its own real endpoint:
- `POST /api/v1/ai/voice-to-text` — accepts an audio `UploadFile`, calls the same
  Gemini transcription path the original function used (check `_shared/aiConfig.ts` /
  the "gemini-3.6-flash" switch from this repo's own git history for the current model), returns
  transcribed text.
- `POST /api/v1/ai/voice-command` — accepts transcribed text (or audio), parses it into a
  structured action/intent per the original function's logic, and either executes or returns the
  parsed action.
- `POST /api/v1/library/eval` (or wherever it fits better architecturally) — reimplements the
  original evaluation logic; if you determine after reading the source that this was purely a
  manual/internal tooling endpoint with no production caller (check §1.8 of
  `ANTIGRAVITY_BACKEND_PROMPT.md`'s instruction to check which edge functions are *actually
  invoked from the UI* — `grep -rn "functions.invoke(" src`), it's acceptable to deprioritize it,
  but say so explicitly in `MIGRATION_NOTES.md` with the grep evidence, rather than marking it
  "ported" when it isn't.
Add tests for both new `ai` endpoints and update the §4 porting table to reflect reality.

### 1.5 No evidence the stack has ever actually run end-to-end

`tests/conftest.py`'s fixtures (`superadmin_token`, `teacher_token`, `student_token`) log in via
real HTTP calls to `/api/v1/auth/login` against real seeded demo accounts — meaning the test
suite can only pass against a fully migrated, seeded, running stack (Postgres + Redis + the
FastAPI app). At the time of this review, Docker was not running and `alembic/versions/` was
empty, and nothing in the repo (no log file, no CI run, no pasted terminal output) demonstrates
that `docker compose up` → `scripts/run_migrations.py` → seed → `pytest` has ever actually been
executed successfully together.

**Fix — do this for real and capture the output:**
```bash
cd backend
docker compose up -d postgres redis minio pgbouncer
python scripts/run_migrations.py                 # must finish with no [ERROR] lines
python scripts/seed_demo_users.py
docker compose up -d backend worker beat
curl -sf http://localhost:8000/health             # must return 200
pytest -v                                         # every test must pass, paste full output
```
Paste the complete, unedited output of each command into `backend/VERIFICATION_LOG.md` (new
file). If any step fails, fix the underlying issue (don't skip/mark-xfail the test) and re-run
until the whole sequence passes clean, then paste the final clean run.

### 1.6 Role/test coverage is not mapped anywhere

`README.md`'s access matrix lists 22 roles. Only 5 test files exist
(`test_auth`, `test_grading`, `test_rls_isolation`, `test_campus_services`,
`test_schedule_conflicts`). A representative sample is fine per the original spec, but right now
there is no statement of *which* roles/tables `test_rls_isolation.py` actually exercises versus
which of the 22 are completely untested.

**Fix:** add a short table to `VERIFICATION_LOG.md` — one row per role in the README's access
matrix — stating which test file(s), if any, cover that role's RLS behavior, and explicitly list
roles with zero coverage (that's fine to leave for a later pass, but it must be visible, not
implied).

---

## 2. Re-run the full original Definition of Done (§12 of `ANTIGRAVITY_BACKEND_PROMPT.md`)

After closing §1's gaps, go back through every bullet in that section one more time and for each
one, paste the specific evidence into `VERIFICATION_LOG.md` — a query result, a test run, a curl
response, a file excerpt. Do not re-assert any bullet as satisfied without evidence attached.

---

## 3. Final report format

When you report back, structure it as:
1. For each of §1.1–§1.6: what you found (confirm or refute the finding above — if you believe a
   finding here is wrong, show the evidence that proves it wrong, don't just disagree), what you
   changed, and the file/line of the fix.
2. The full, final, reconciled numbers (tables/policies/functions/enums) with their verification
   query shown.
3. A link to `VERIFICATION_LOG.md` and confirmation every command in it was actually run, not
   predicted.

Do not say "100% complete" unless every item above has pasted evidence. If something genuinely
can't be fully closed in this pass (e.g. a design decision needs the user's input), say so
explicitly and name the open question — that is a better outcome than a false "done".
