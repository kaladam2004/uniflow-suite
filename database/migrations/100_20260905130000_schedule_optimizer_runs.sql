-- Phase 2 Milestone 4: audit trail for the local-search optimizer.
-- schedule_version_id is nullable because schedule_versions has no
-- draft/approval status machine yet (that's Milestone 5) — an optimizer run
-- in this milestone only ever improves a not-yet-persisted preview.

CREATE TABLE public.schedule_optimizer_runs (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id                uuid NOT NULL REFERENCES public.faculties(id) ON DELETE CASCADE,
  semester_id               uuid NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  schedule_version_id       uuid REFERENCES public.schedule_versions(id) ON DELETE SET NULL,
  seed                      bigint NOT NULL,
  rules_snapshot            jsonb NOT NULL,
  iterations_run            integer NOT NULL,
  initial_cost              numeric NOT NULL,
  final_cost                numeric NOT NULL,
  hard_violations_at_finish integer NOT NULL,
  move_log                  jsonb NOT NULL DEFAULT '[]'::jsonb,
  duration_ms               integer NOT NULL,
  created_by                uuid,
  created_at                timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_schedule_optimizer_runs_faculty_semester
  ON public.schedule_optimizer_runs (faculty_id, semester_id, created_at DESC);

ALTER TABLE public.schedule_optimizer_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "optimizer runs read by schedule viewers"
ON public.schedule_optimizer_runs FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','academic_council']::app_role[])
);

CREATE POLICY "optimizer runs written by schedule managers"
ON public.schedule_optimizer_runs FOR INSERT TO authenticated
WITH CHECK (
  public.has_any_role(auth.uid(), ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[])
);

COMMENT ON TABLE public.schedule_optimizer_runs IS
  'Audit trail for the local-search (simulated annealing) optimizer — records
   the seed, rules used, and the log of ACCEPTED IMPROVING moves so a run is
   reproducible and explainable rather than a black box. The AI-generated
   narrative shown to users summarizes this log; it never chooses placements.';
