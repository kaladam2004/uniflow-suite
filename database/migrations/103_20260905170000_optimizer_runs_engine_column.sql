-- CP-SAT adapter architecture (hardening follow-up): record which engine
-- actually produced each optimizer run, and — for cpsat — the solver's own
-- reported status (OPTIMAL/FEASIBLE/INFEASIBLE/UNKNOWN/ERROR). Without this,
-- schedule_optimizer_runs would be an audit trail that can't distinguish a
-- local-search run from a CP-SAT run, defeating the point of making the
-- engine pluggable. Default 'local_search' matches every pre-existing row
-- and the unchanged production default (see
-- supabase/functions/ai-schedule-generate/_optimizerAdapter.ts).
ALTER TABLE public.schedule_optimizer_runs
  ADD COLUMN IF NOT EXISTS engine text NOT NULL DEFAULT 'local_search',
  ADD COLUMN IF NOT EXISTS solver_status text;

DO $$
BEGIN
  ALTER TABLE public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_engine_check CHECK (engine IN ('local_search', 'cpsat'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_solver_status_check
    CHECK (solver_status IS NULL OR solver_status IN ('OPTIMAL', 'FEASIBLE', 'INFEASIBLE', 'UNKNOWN', 'ERROR'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
