# CP-SAT reference optimizer service

## Why this is a separate service, not part of the Supabase Edge Function

The AI Schedule Center's production optimizer
(`supabase/functions/ai-schedule-generate/_optimizer.ts`) runs as a Deno
Supabase Edge Function. Google OR-Tools (the library that provides CP-SAT)
has no maintained WASM/JS build and Deno's V8 isolate has no FFI, so the
actual CP-SAT solver **cannot run inside that runtime** — this is a real
platform constraint, not a decision made for convenience. Two options were
considered:

1. Fake it: relabel the existing simulated-annealing engine as "CP-SAT."
   Rejected — dishonest, and the point of naming CP-SAT specifically was to
   get its actual optimality guarantees, which local search cannot provide.
2. Build a real constraint-optimization engine in TypeScript modeled on
   CP-SAT's ideas (decision variables + hard constraints as
   effectively-infinite-cost violations + a weighted soft objective),
   which is what shipped in production, **plus** architect the system so a
   literal CP-SAT solve can be plugged in later without touching any
   calling code, once someone is ready to provision and pay for the
   external infrastructure it needs. That's this directory.

This service is **not deployed by default** and the production system does
not depend on it — `CPSAT_SERVICE_URL` is unset in every environment unless
an operator deliberately stands this up. Until then, every optimizer call
transparently uses the in-process local-search engine, exactly as before
this architecture existed.

## How it plugs in

`supabase/functions/ai-schedule-generate/_optimizerAdapter.ts` defines an
`OptimizerAdapter` interface with two implementations:

- `LocalSearchAdapter` — wraps the existing `runOptimizer` (simulated
  annealing). This is the default and requires no configuration.
- `CPSATAdapter` — POSTs to `${CPSAT_SERVICE_URL}/optimize` (this service)
  and maps its response back into the same result shape.

`resolveOptimizerAdapter(requested, warnings)` picks between them based on
an `engine` field the caller can pass to `ai-schedule-optimize`
(`"local_search"` | `"cpsat"` | `"auto"`, default `"local_search"`):

- `"cpsat"` explicitly requested but `CPSAT_SERVICE_URL` unset →
  **throws**, with a message pointing back to this README. It never
  silently substitutes local search for an explicit CP-SAT request — a
  caller who asked for CP-SAT must be told honestly it didn't run.
- `"auto"` → prefers CP-SAT if configured, falls back to local search (with
  a pushed warning) on any failure — appropriate for a best-effort
  improvement pass, not for a run whose provenance must be exact.
- default (`"local_search"` or omitted) → unchanged production behavior.

Every optimizer run is still recorded in `schedule_optimizer_runs`,
including a new `engine` column (`'local_search'` or `'cpsat'`) and
`solver_status` (CP-SAT's own reported status, or `NULL` for local search,
which has no concept of provable optimality — it is an anytime heuristic
that always keeps its best-found solution, but has no way to prove that
solution is unbeatable). See migration
`20260905170000_optimizer_runs_engine_column.sql`.

## Running it locally

```bash
cd services/cpsat-optimizer
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8080
```

Then point the edge function at it (Supabase project → Edge Functions →
Secrets):

```
CPSAT_SERVICE_URL=http://<your-host>:8080
```

`ortools` is confirmed installable via plain `pip install ortools` (tested
with 9.15.6755); no special build toolchain is required on Linux/macOS.

## Deploying it for real

This is a stateless HTTP service with no database access and no auth of its
own — it only ever receives an already-authorized, already-role-checked
request forwarded by the `ai-schedule-optimize` edge function, which is
itself behind Supabase auth + RLS. Any container host works:

- **Google Cloud Run** (natural fit given OR-Tools is a Google project):
  `gcloud run deploy cpsat-optimizer --source services/cpsat-optimizer --allow-unauthenticated=false --min-instances=0`.
  Put it behind IAM or a shared-secret header if you want to restrict who
  can call it beyond "knows the URL."
- **Fly.io / Render / any Docker host**: the included `Dockerfile` builds
  and runs as-is.
- Give it a generous CPU allocation — CP-SAT is CPU-bound and multi-threaded
  (`num_search_workers = 8` in `app.py`; tune to the host's core count).

If exposed on the public internet, add authentication (a shared secret
header checked in `app.py`, or put it behind Cloud Run's IAM) — the current
`CPSATAdapter` does not send any credential, since no deployment target was
provisioned as part of this work. Add one before deploying anywhere
reachable outside a private network.

## Request/response contract

`POST /optimize`:

```jsonc
{
  "lessons": [{ "id", "group_id", "teacher_id", "subject_id", "subject_name",
                "classroom_id", "classroom_label", "lesson_kind",
                "weekday", "time_slot_id", "slot_number",
                "start_time", "end_time" }, "..."],
  "slots": [{ "id", "slot_number", "start_time", "end_time" }, "..."],
  "classrooms": [{ "id", "label", "type", "capacity" }, "..."],
  "weekdays": ["mon", "tue", "..."],
  "rules": { "max_teacher_daily", "max_group_daily", "day_balance_weight",
             "subject_spread_penalty", "teacher_overload_penalty",
             "morning_preference_weight", "gap_penalty_weight", "..." },
  "availability": { "<teacherId>:<weekday>": [{ "start_time", "end_time" }] },
  "group_size": { "<groupId>": 27 },
  "time_budget_ms": 30000,
  "seed": 123456
}
```

Response: the same `lessons` array with `weekday` / `time_slot_id` /
`slot_number` / `start_time` / `end_time` / `classroom_id` /
`classroom_label` updated to CP-SAT's chosen assignment, plus
`initial_cost`, `final_cost`, `iterations_run` (always `null` — CP-SAT has
no iteration count, it has a proof search), `hard_violations_at_finish`,
`seed`, `solver_status`, `wall_time_s`.

## Known simplifications (read before trusting a "final_cost" comparison)

CP-SAT's own objective (what it actually searches to minimize) covers:

- Hard: no teacher/room/group double-booking, teacher availability windows,
  room type + capacity match — all enforced as true constraints, never
  violable in a `FEASIBLE`/`OPTIMAL` solution.
- Soft, natively optimized: morning preference, teacher daily-overload
  penalty, per-group day-balance (via a sum-of-squares proxy for variance —
  exact when a group's total lesson count is fixed, which it is here).

**Not encoded in CP-SAT's own objective**: `subject_spread_penalty` (same
subject twice in one day) and `gap_penalty_weight` (idle slots between a
group's first and last lesson that day). Both are computable in CP-SAT with
more modeling effort (subject-spread via per-subject-per-day boolean sums
like the teacher-overload term; gaps via `AddMinEquality`/`AddMaxEquality`
over each group-day's occupied slot numbers, gated by day-membership
booleans) — omitted here to keep this reference implementation reviewable,
not because they're impossible. `final_cost`/`initial_cost` in the response
are still computed by `full_cost()`, a plain-Python port of
`_optimizer.ts`'s `computeCost`, applied to whatever CP-SAT actually
produced — so the reported numbers stay comparable to the local-search
engine's numbers even though CP-SAT didn't directly chase those two terms.
A schedule with a slightly better CP-SAT-objective score can therefore
still show a slightly worse `final_cost` than expected if it happens to
cluster same-subject lessons — that's a real, disclosed gap in this
reference model, not a bug to silently patch over.

## On "optimal"

`solver_status` is `solver.StatusName()` verbatim. `"OPTIMAL"` here means
CP-SAT's own model (the constraints and objective terms actually listed
above) was proven optimal — it is **not** a claim that the schedule is
optimal against the full cost function used for comparison (which includes
the two un-encoded soft terms). Never present `"OPTIMAL"` from this service
as "the best possible university schedule" without that caveat.
