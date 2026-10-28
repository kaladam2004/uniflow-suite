# SMART UMS — Python Backend Build: Master Prompt for Antigravity

> Paste this entire file as your instruction to Antigravity. It is self-contained: it tells the
> agent what to read, in what order, what to build, and the non-negotiable constraints.
> The frontend (`src/`) is NOT to be touched in this phase — it will be re-pointed at the new
> backend in a later, separate task. Do not refactor, rename, or "fix" anything under `src/`.

---

## 0. Mission

Smart UMS is a full university management system for a university in Tajikistan, currently
built on React/Vite/TypeScript on the frontend and **Supabase** (hosted Postgres + Auth + Edge
Functions + Storage) on the backend. The university does not want its data (students, grades,
contracts, staff, dormitory, library, exams, AI chat logs) stored outside its own
infrastructure. The app has also outgrown Supabase's free/managed-tier limits.

**Your job:** design and build a self-hosted Python backend that fully replaces Supabase, running
against a **local PostgreSQL** database, while preserving 100% of the existing business logic,
roles, permissions, and data model. The backend must be **fully asynchronous end-to-end** and
built to sustain **millions of requests per day** (bursty load, peaking around class
start/end times and exam periods — not a flat average).

The React frontend keeps calling the Supabase JS SDK for now and is out of scope. Your output is
a standalone `backend/` service that, in a later phase, the frontend will be switched to call
instead of Supabase. Because of that later phase, API shapes should be clean and sensible now —
do not contort the new API to literally mirror `supabase-js` calls.

---

## 1. Required reading — read these BEFORE writing any code, in this order

All paths are relative to the repo root (`/Users/hikmatullo/Smart UMS`).

1. **`README.md`** (full file, ~1500 lines). This is the single most important document in the
   repo — it already documents, in Tajik, the architecture, every module, the full role list,
   the role↔permission access matrix, the database structure, core workflows, the grading/GPA
   formulas, and the RLS/security model. Treat sections "Модулҳои система", "Ролҳо ва
   вазифаҳо", "Матритсаи дастрасӣ", "Структураи базаи маълумот", "Workflow-и асосӣ",
   "Формулаи баҳогузорӣ ва GPA", and "Хавфсизӣ ва RLS" as close to a product spec.
2. **`supabase/DATABASE_SCHEMA.json`** — machine-readable snapshot: 132 tables, all columns,
   `relationships_flat` (foreign keys), `relationship_count`, `enums`, and `function_names`. Use
   this as the authoritative list of tables/columns/types to model in SQLAlchemy. Cross-check
   nullability/defaults against the migrations themselves when in doubt.
3. **`supabase/migrations/*.sql`** (161 files, chronologically named by timestamp prefix —
   process them in filename order). These are the canonical DDL history: table definitions,
   **every `CREATE POLICY` (RLS) statement (505 of them)**, triggers, Postgres functions,
   `CREATE EXTENSION` statements (`vector`, `pg_cron`, `pg_net`), and enum types. Do not
   summarize-and-skip this — the RLS policies in these files ARE the authorization system; you
   will port them close to verbatim (see §5).
4. **`supabase/production_setup.sql`** and **`supabase/seed/synthetic/*`** — initial setup /
   seed data, useful for local dev seeding and for understanding realistic data shapes.
5. **`supabase/functions/**/index.ts`** (30 Deno/TypeScript edge functions plus `_shared/`) —
   this is business logic that must be ported to Python. Read every one. Pay special attention
   to `_shared/aiLog.ts`, `_shared/aiGovernance.ts`, `_shared/aiConfig.ts` (shared AI
   rate-limiting/logging/model-selection helpers used by most `ai-*` functions — these need a
   Python equivalent used consistently across all AI endpoints).
6. **`src/integrations/supabase/types.ts`** — Supabase-generated TS types. Use as a second
   cross-check source for exact column names/types/enums against `DATABASE_SCHEMA.json`
   (generated types are sometimes more precise about nullability/unions).
7. **`src/contexts/AuthContext.tsx`** — shows exactly what shape of session/user/claims/role the
   frontend currently expects from `auth`. Your new JWT's claim shape must be a superset of this
   so that the future frontend cutover is a small diff, not a rewrite.
8. **Enumerate the real API surface actually used by the UI** (do this with `grep`, don't guess):
   - `grep -rohE "supabase\.from\(['\"][a-z_0-9]+['\"]" src --include="*.ts*"` → every table the
     UI reads/writes (919 call sites across ~682 distinct table references at last count).
   - `grep -rn "supabase\.rpc(" src --include="*.ts*"` → every Postgres RPC function called
     directly from the UI (28 call sites) — these are Postgres functions defined in the
     migrations; find each definition and port its logic into a Python service function.
   - `grep -rn "functions.invoke(" src --include="*.ts*"` → every edge function actually invoked
     from the UI (27 call sites) — cross-reference against the 30 functions in `supabase/functions/`.
   This tells you the *real, used* surface area, as opposed to dead code in migrations/functions.
9. **`src/pages/`** directory listing — the 22 top-level role folders (`academic-council`,
   `admin`, `curator`, `dean`, `dormitory`, `exam-manager`, `head-of-department`, `librarian`,
   `library`, `parent`, `public`, `ratingPeriods`, `rector`, `registrar`, `student`,
   `super-admin`, `teacher`, `test-center`, `vice-dean`, plus `auth` and `_shared`) are the real
   functional modules of the system. Your backend's domain module boundaries (§6) should map
   onto these, not onto an arbitrary split.
10. **`AUDITS/`** and `WORKING.md`** — skim for any documented bug fixes or business-rule
    clarifications (e.g. the parent_id / duplicate-route bugs already fixed in the frontend) that
    reveal subtle data-model gotchas (e.g. `parent_students.parent_id` references
    `parent_profiles.id`, **not** `auth.users.id` — do not assume every `*_id` column points at
    `auth.users`).

Do not skip ahead to writing models/endpoints until you can answer: how many tables, how many
RLS policies, which 30 edge functions map to which new Python module, and what the JWT claim
shape must contain.

---

## 2. Technology decision — already made, do not re-litigate

**FastAPI**, not Django REST Framework. Rationale (for your own consistency, not something to
second-guess mid-build):

- The hard requirement is **fully async, end-to-end, at high concurrency**. FastAPI/Starlette is
  async-native from the ground up. Django's async support (4.1+) is partial: the ORM's async
  methods still largely proxy to a sync thread pool under the hood, middleware/signals are
  frequently sync, and DRF's serializers/viewsets are sync by default — you'd be fighting the
  framework to get the properties this project needs.
- SQLAlchemy 2.0 (async) + `asyncpg` gives a true non-blocking driver all the way to Postgres.
- This is a pure API backend (no server-rendered templates, no need for Django's admin site —
  the React SPA is staying). FastAPI's lean surface fits an API-only service better.
- Automatic OpenAPI/JSON Schema generation from Pydantic v2 models gives the future frontend
  cutover a ready-made, typed contract (can even codegen a TS client later).
- Pydantic v2 validation is fast (Rust core) — matters at the request volume targeted here.

---

## 3. Target stack

- **Python 3.12**, FastAPI, Uvicorn (with `uvloop` + `httptools`), Gunicorn as process manager
  for multiple Uvicorn workers in production.
- **SQLAlchemy 2.0** (async ORM, `asyncpg` driver) + **Alembic** for migrations.
- **Pydantic v2** for request/response schemas, **pydantic-settings** for config/env.
- **PostgreSQL 16** locally, with the `vector` (pgvector), `pg_cron`-equivalent, and other
  extensions the migrations require — see §5 for what changes vs. Supabase-hosted Postgres.
- **Redis 7** — caching, rate limiting, pub/sub, and as the broker for the task queue.
- **Celery** (or `arq` if you prefer a lighter fully-async-native queue — your call, but justify
  it in `backend/README.md`) for background/long-running jobs: AI quiz generation/grading,
  embeddings backfill, bulk exports, schedule optimization, syllabus generation.
- **APScheduler or Celery beat** replacing Postgres `pg_cron` jobs found in the migrations
  (`run-scheduled-exports`, embedding backfills, etc.).
- **MinIO** (S3-compatible, self-hosted) replacing Supabase Storage buckets, behind a thin
  storage-service abstraction so it could later be swapped for real S3 without touching callers.
- **python-jose** or **PyJWT** for JWT, **passlib[argon2]** for password hashing — replacing
  Supabase Auth with a first-party auth module.
- **httpx.AsyncClient** for all outbound calls (Gemini API etc. — see the `ai-*` edge functions
  and the recent `fix(voice-to-text)` / "Gemini-ро барои озмун истифода кард" commits in this
  repo's history for which model/endpoint is currently in use).
- **structlog** for structured async-safe logging, **OpenTelemetry** for tracing/metrics,
  **Prometheus** exporter for request-rate/latency metrics.
- **PgBouncer** in front of Postgres (transaction pooling) so thousands of concurrent FastAPI
  async connections don't each need a dedicated Postgres backend process.
- **Docker Compose** for local dev (postgres, redis, minio, pgbouncer, backend, worker, beat);
  design so the same images run in production behind a load balancer (Nginx/Caddy/Traefik) with
  multiple stateless backend replicas.
- **pytest + pytest-asyncio + httpx.AsyncClient** for tests, **polyfactory** or **factory_boy**
  for fixtures, **Locust** or **k6** for load testing against the throughput target.

---

## 4. Critical architecture decision: preserve the existing RLS instead of re-deriving it

The migrations contain **505 `CREATE POLICY` statements across 96 files** and **945 uses of
`auth.uid()`**. These encode the entire authorization model for 22 different roles. Rewriting
that logic by hand in Python application code is the single biggest risk of this migration —
every rewritten rule is a chance to reintroduce a permission bug.

**Do this instead:** keep PostgreSQL's native Row-Level Security turned on, port the migrations
close to verbatim, and make the Python backend responsible only for *setting the session context
that the existing policies already read* — exactly what Supabase/PostgREST does today.

Concretely:

1. Create a minimal local **`auth` schema** (Supabase's `auth.users` is referenced by 133
   foreign keys across the migrations — you cannot drop it, you must recreate a compatible
   stand-in). It needs at least: `auth.users(id uuid primary key, email text, encrypted_password
   text, created_at, ...)` — enough columns that the FK references and any `auth.users` column
   reads in the migrations/functions still resolve.
2. Recreate `auth.uid()` and `auth.jwt()` as SQL functions reading from Postgres session GUCs,
   e.g.:
   ```sql
   create or replace function auth.uid() returns uuid as $$
     select coalesce(current_setting('request.jwt.claim.sub', true), null)::uuid
   $$ language sql stable;

   create or replace function auth.jwt() returns jsonb as $$
     select coalesce(current_setting('request.jwt.claims', true), '{}')::jsonb
   $$ language sql stable;
   ```
3. In the FastAPI DB-session dependency, at the start of every request's transaction, run:
   ```sql
   select set_config('request.jwt.claims', :claims_json, true);
   select set_config('request.jwt.claim.sub', :sub, true);
   ```
   populated from the verified JWT for that request (or left unset/anonymous for public routes).
   This must happen **inside the same transaction** as the subsequent queries (session-local
   `SET LOCAL`/`set_config(..., true)` semantics), so it cannot leak across pooled connections.
4. Run the 161 migration files in order against the local database to build the `public` schema,
   RLS policies, triggers, and functions essentially unchanged. Only edit a migration file's SQL
   where it does something Supabase-platform-specific that has no local equivalent (e.g. a
   `supabase_functions.http_request` trigger, or anything under the `storage.*`/`net.*`
   schemas) — list every such edit you make in `backend/MIGRATION_NOTES.md` with a one-line
   reason.
5. For anything currently enforced by Supabase Storage bucket policies (17 references to
   `storage.*` in the migrations), reimplement the equivalent access check in the Python storage
   service, since MinIO doesn't share Postgres's RLS.

This approach means your SQLAlchemy models are a straightforward reflection of the existing 132
tables, and your FastAPI dependency layer's main authorization job is "resolve the caller's
identity and role, set the GUCs, let Postgres enforce the rest" — not reimplementing 505 policies
as `if` statements.

---

## 5. Auth module specifics

- New `POST /api/v1/auth/login`, `/auth/refresh`, `/auth/logout`, and whatever
  signup/invite flow `supabase/functions/admin-create-student`, `admin-manage-user`,
  `student-intake-*`, and `seed-superadmin`/`seed-users` currently implement — port their logic.
- Issue a JWT whose claims are a **superset** of what `AuthContext.tsx` and the RLS policies
  currently expect: at minimum `sub` (user id, matching `auth.users.id`), `role`, `email`, and
  whatever `app_metadata`/custom claims the policies check via `auth.jwt() ->> 'role'` (search
  the migrations for every `auth.jwt() ->>` / `auth.jwt() -> 'app_metadata'` usage and make sure
  every one of those keys is present in the new token).
- Passwords: migrate existing Supabase-hashed passwords if feasible (Supabase uses bcrypt via
  GoTrue) or plan a one-time forced password reset — decide and document which in
  `backend/MIGRATION_NOTES.md`; don't silently drop existing credentials.

---

## 6. Backend project structure

```
backend/
  pyproject.toml
  alembic.ini
  docker-compose.yml
  Dockerfile
  README.md                     # setup, run, decisions (esp. Celery vs arq choice)
  MIGRATION_NOTES.md             # every deviation from the original Supabase schema/policies
  alembic/
    versions/                   # one revision per original supabase/migrations/*.sql file,
                                 # executed via op.execute(<raw sql>), in original order,
                                 # then new revisions authored normally going forward
  app/
    main.py                     # app factory, lifespan (DB pool, Redis, task queue startup)
    core/
      config.py                 # pydantic-settings
      security.py               # JWT issue/verify, password hashing
      db.py                     # async engine/session factory + the GUC-setting dependency (§4)
      cache.py                  # redis client
      logging.py
      rate_limit.py
      exceptions.py             # shared HTTPException subclasses, error envelope
      pagination.py             # shared list-endpoint pagination/filtering/sorting
    auth/                       # login/refresh/logout, user provisioning
    users/                      # profiles for every role, role assignment
    academic/                   # faculties, departments, courses, curricula, syllabus
    schedule/                   # timetable, schedule-generate/optimize/validate, conflicts
    exams/                      # exam management, grading, results, test-center
    journal/                    # grade journal, attendance
    ratings/                    # rating periods, ratings, GPA calculation (port the formula
                                 # documented in README.md "Формулаи баҳогузорӣ ва GPA")
    library/                    # catalog, RAG chat, embeddings (pgvector)
    dormitory/                  # dorm management, priority scoring
    contracts/                  # student contracts / finance
    announcements/
    notifications/
    parent_portal/
    registrar/
    student_intake/
    reports_exports/            # scheduled export jobs
    ai/                         # ai-assistant, ai-chat, ai-quiz-generate/grade,
                                 # ai-schedule-*, syllabus-generate, voice-to-text, voice-command,
                                 # dorm-priority-score, library-chat/eval/ingest — plus the shared
                                 # rate-limit/logging/model-config helpers ported from
                                 # supabase/functions/_shared/*
    common/                     # cross-domain shared schemas/enums
  workers/
    celery_app.py / arq_app.py
    tasks/                      # one module per background job, mirroring app/ai, app/reports_exports, etc.
  tests/
    conftest.py                 # async test client, test DB/transaction rollback fixtures
    <mirrors app/ structure>
  scripts/
    run_migrations.py           # applies supabase/migrations/*.sql (or the ported alembic
                                 # revisions) + creates the compatibility auth schema first
    seed_dev_data.py
```

Each domain package (`app/<domain>/`) follows: `models.py` (SQLAlchemy), `schemas.py` (Pydantic),
`router.py` (FastAPI `APIRouter`), `service.py` (business logic / use-cases), `repository.py`
(query functions) — keep routers thin, push logic into `service.py` so it's unit-testable without
spinning up HTTP.

This is a **modular monolith**, not microservices — one university, one deployable backend,
scaled horizontally by running more stateless replicas, not by splitting services.

---

## 7. Edge-function → Python porting map

Port all 30 functions in `supabase/functions/` (read each `index.ts` first). Classify each as a
**synchronous endpoint** (fast, request/response) or a **background task** (slow, or calls a
third-party AI API) and route accordingly:

- Background tasks (queue via Celery/arq, return a job id / use polling or a webhook/websocket
  for completion): `ai-quiz-generate`, `ai-quiz-grade`, `ai-schedule-generate`,
  `ai-schedule-generate-faculty`, `ai-schedule-optimize`, `ai-schedule-validate`,
  `syllabus-generate`, `library-backfill-embeddings`, `library-ingest`, `run-scheduled-exports`,
  `dorm-priority-score` (if computed in bulk).
- Synchronous AI endpoints (still async I/O, but respond inline): `ai-assistant`, `ai-chat`,
  `library-chat`, `voice-command`, `voice-to-text`.
- Plain CRUD/business endpoints, no AI involved: `admin-create-student`, `admin-manage-user`,
  `student-intake-create/get/submit/upload-document`, `schedule-conflicts`,
  `schedule-readiness`, `seed-demo`, `seed-superadmin`, `seed-users`, `ai-ops-status`,
  `library-eval`, `grade-live-answer`.

Carry over the `_shared/aiLog.ts`, `_shared/aiGovernance.ts` (rate limiting/governance), and
`_shared/aiConfig.ts` (provider/model selection, "safe Gemini path" per the recent commit
history) logic as shared Python utilities in `app/ai/_shared/`, used consistently by every AI
route — don't reimplement rate limiting/logging per-endpoint.

---

## 8. API conventions

- All routes under `/api/v1/...`, resource-oriented REST, one router per domain module.
- Standard pagination envelope (limit/offset or cursor — pick one, document it) on every list
  endpoint; **no unbounded `SELECT *`** — every list query must paginate.
- Standard error envelope (`{"error": {"code": ..., "message": ..., "details": ...}}`) via a
  shared exception handler.
- Bearer JWT auth on every non-public route; a FastAPI dependency resolves the current user +
  role once and makes it available to both the route and the DB-session GUC-setter (§4).
- Auto-generated OpenAPI docs at `/docs` — treat the schema as the contract the future frontend
  cutover will consume.
- Idempotency keys (header-based) on AI-generation and bulk-export endpoints, since those may be
  retried by clients.
- Avoid N+1 queries: use SQLAlchemy `selectinload`/`joinedload` explicitly per query, not lazy
  defaults, given the relationship density implied by 132 tables.

---

## 9. Performance & scale requirements (non-negotiable)

- **No blocking calls on the event loop, anywhere.** No sync DB driver, no sync `requests` calls,
  no sync file I/O inside an `async def` route/service — use `asyncpg`, `httpx.AsyncClient`,
  `aiofiles`/offload-to-thread for any unavoidable blocking call.
- Stateless app processes — no in-memory session state — so horizontal scaling is just "run more
  Uvicorn/Gunicorn replicas behind a load balancer."
- PgBouncer in transaction-pooling mode in front of Postgres; tune SQLAlchemy's async pool size
  per replica accordingly (don't let N replicas × pool_size exceed what PgBouncer/Postgres can
  hold).
- Redis-backed caching for expensive/hot read endpoints (dashboards, schedules, rating
  aggregates) with explicit TTLs and explicit cache-invalidation on the corresponding writes —
  don't cache blindly.
- Every slow operation (AI calls, bulk export, embeddings, schedule optimization) goes through
  the background task queue, never inline in a request handler.
- Rate limiting per user/IP (reuse the AI-governance logic from §7 for AI routes; add a general
  limiter for everything else).
- Design and note (in `backend/README.md`) a concrete load-test target, e.g. sustaining
  several hundred requests/second with p95 latency under ~200ms on cached/simple reads, with
  graceful degradation (queueing, not crashing) under burst load several times that size around
  class-start/exam-period peaks. Include a Locust/k6 script in `backend/tests/load/` that
  exercises the busiest endpoints (schedule, journal, dashboard aggregates) so this is actually
  measurable, not just asserted.

---

## 10. Guardrails

- Do **not** touch anything under `src/` (the frontend) in this task.
- Do **not** delete or modify the existing `supabase/` directory — it remains the historical
  reference until the frontend cutover phase.
- Do **not** invent business rules that aren't in the migrations/edge functions/README. If
  something is genuinely ambiguous, write it to `backend/MIGRATION_NOTES.md` as an open question
  rather than guessing.
- Preserve existing Tajik-language strings found in enums/seed data/constants exactly as they
  are — do not translate or "clean up" user-facing text.
- No secrets in code — everything via env vars / `pydantic-settings`, with a `.env.example` in
  `backend/`.
- Keep commits scoped to `backend/` (plus the ported migration files if you choose to also mirror
  them under `backend/alembic/`) — don't touch unrelated files.

---

## 11. Suggested build phases

1. **Phase 0 — skeleton & auth.** Docker Compose stack (postgres+redis+minio+pgbouncer+backend),
   compatibility `auth` schema + GUC shim (§4), migration runner applying all 161 SQL files,
   auth module (§5), `/health` endpoint, CI running tests + migrations on every push.
2. **Phase 1 — core domains.** `users`, `academic`, `registrar` — enough to create/read
   students, teachers, courses, departments end-to-end with RLS enforced.
3. **Phase 2 — academic workflows.** `schedule`, `exams`, `journal`, `ratings` (incl. the GPA
   formula from the README).
4. **Phase 3 — campus services.** `library`, `dormitory`, `contracts`, `announcements`,
   `notifications`, `parent_portal`, `student_intake`.
5. **Phase 4 — AI & background jobs.** Everything in §7's background-task list, Celery/arq +
   beat/APScheduler wiring, pgvector-backed library search.
6. **Phase 5 — hardening.** Caching pass, rate limiting, load testing against the §9 target,
   observability (structured logs, metrics, tracing), `backend/README.md` finalized with
   deployment instructions.

Report progress phase-by-phase; don't attempt all 132 tables' worth of endpoints in one pass.

---

## 12. Definition of done (for the full task)

- `docker compose up` in `backend/` brings up a working stack; `/health` returns 200.
- All 132 tables from `DATABASE_SCHEMA.json` exist locally with their original RLS policies
  active, verified by a test that the same query returns different results for two users with
  different roles exactly as the original policies intend for at least a representative sample
  of tables.
- Auth issues JWTs whose claims satisfy every `auth.jwt() ->> '...'` check found in the
  migrations.
- Every one of the 30 edge functions has a Python equivalent per the §7 mapping, with tests.
- `backend/README.md` documents setup, the Celery-vs-arq decision, and how to run the load test.
- `backend/MIGRATION_NOTES.md` lists every deviation from the original schema/policies/functions.
- Test suite (`pytest`) passes in CI; load test script exists and its target numbers are stated.
