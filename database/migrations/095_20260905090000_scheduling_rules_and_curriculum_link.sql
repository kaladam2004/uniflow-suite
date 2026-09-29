-- Phase 2 Milestone 1: configurable scheduling rules + explicit group→curriculum link
-- No hardcoded university rules: MAX_TEACHER_DAILY / shift-cutoff magic numbers in
-- ai-schedule-generate move here, per-faculty overridable, with one global default row.
-- Group→curriculum_plan linkage is explicit (vice_dean configures it), never guessed —
-- `groups` has no study_form column so auto-matching to curriculum_plans would be
-- ambiguous; and there is no semester_number on `semesters`, so which curriculum
-- semester a group currently occupies is also configured explicitly rather than
-- derived by fragile date arithmetic.

CREATE TABLE public.scheduling_rules (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id                uuid REFERENCES public.faculties(id) ON DELETE CASCADE,
  max_teacher_daily         smallint NOT NULL DEFAULT 3,
  max_group_daily           smallint NOT NULL DEFAULT 4,
  shift1_slot_ids           uuid[] NOT NULL DEFAULT '{}',
  shift2_slot_ids           uuid[] NOT NULL DEFAULT '{}',
  day_balance_weight        numeric NOT NULL DEFAULT 20,
  subject_spread_penalty    numeric NOT NULL DEFAULT 40,
  teacher_overload_penalty  numeric NOT NULL DEFAULT 12,
  morning_preference_weight numeric NOT NULL DEFAULT 5,
  gap_penalty_weight        numeric NOT NULL DEFAULT 10,
  optimizer_time_budget_ms  integer NOT NULL DEFAULT 20000,
  optimizer_max_iterations  integer NOT NULL DEFAULT 5000,
  created_by                uuid,
  updated_by                uuid,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scheduling_rules_positive CHECK (
    max_teacher_daily > 0 AND max_group_daily > 0
    AND optimizer_time_budget_ms > 0 AND optimizer_max_iterations > 0
  )
);

-- One row per faculty, and at most one global-default row (faculty_id IS NULL).
CREATE UNIQUE INDEX scheduling_rules_faculty_unique
  ON public.scheduling_rules (faculty_id) WHERE faculty_id IS NOT NULL;
CREATE UNIQUE INDEX scheduling_rules_global_unique
  ON public.scheduling_rules ((faculty_id IS NULL)) WHERE faculty_id IS NULL;

ALTER TABLE public.scheduling_rules ENABLE ROW LEVEL SECURITY;

-- Read: anyone who can already see schedules (same role set the schedule tables use).
CREATE POLICY "scheduling rules read by schedule viewers"
ON public.scheduling_rules FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','academic_council']::app_role[])
);

-- Write: super_admin always; vice_dean/dean only their own faculty's row (not the
-- global default, and not another faculty's row).
CREATE POLICY "scheduling rules managed by super admin"
ON public.scheduling_rules FOR ALL TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]));

CREATE POLICY "scheduling rules managed by own faculty dean vice_dean"
ON public.scheduling_rules FOR ALL TO authenticated
USING (
  faculty_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id
  )
)
WITH CHECK (
  faculty_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id
  )
);

CREATE TRIGGER update_scheduling_rules_updated_at
BEFORE UPDATE ON public.scheduling_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed one global-default row so the app always has *something* to fall back to.
-- max_teacher_daily=3 matches the value that was previously hardcoded in
-- supabase/functions/ai-schedule-generate/_scoring.ts — kept as the transitional
-- default, but now visible and editable instead of buried in code.
INSERT INTO public.scheduling_rules (faculty_id) VALUES (NULL);

COMMENT ON TABLE public.scheduling_rules IS
  'Configurable scheduling constraints/weights — one optional row per faculty,
   one required global-default row (faculty_id IS NULL). Replaces hardcoded
   constants that used to live in the ai-schedule-generate edge function.';

-- ── Explicit group→curriculum link (per group+semester, never auto-guessed) ──
ALTER TABLE public.group_schedule_configs
  ADD COLUMN curriculum_plan_id uuid REFERENCES public.curriculum_plans(id) ON DELETE SET NULL,
  ADD COLUMN curriculum_semester_number smallint,
  ADD CONSTRAINT group_schedule_configs_curriculum_pair_check
    CHECK ((curriculum_plan_id IS NULL) = (curriculum_semester_number IS NULL));

COMMENT ON COLUMN public.group_schedule_configs.curriculum_plan_id IS
  'Explicitly configured by the schedule manager — groups has no study_form column,
   so which curriculum_plans row applies cannot be safely auto-matched.';
COMMENT ON COLUMN public.group_schedule_configs.curriculum_semester_number IS
  'Which curriculum_subjects.semester_number this group currently occupies.
   Explicit (not derived) because semesters has no absolute semester_number and
   the chronological-ordinal trick used for a single student''s transcript history
   does not generalize to a group scheduled prospectively.';
