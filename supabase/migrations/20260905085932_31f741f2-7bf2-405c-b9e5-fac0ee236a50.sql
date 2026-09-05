-- ═════════ calendar_events ═════════
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT        NOT NULL,
  description   TEXT,
  type          TEXT        NOT NULL DEFAULT 'event',
  start_at      TIMESTAMPTZ NOT NULL,
  end_at        TIMESTAMPTZ NOT NULL,
  all_day       BOOLEAN     NOT NULL DEFAULT false,
  location      TEXT,
  classroom_id  UUID        REFERENCES public.classrooms(id) ON DELETE SET NULL,
  group_id      UUID        REFERENCES public.groups(id)    ON DELETE SET NULL,
  faculty_id    UUID        REFERENCES public.faculties(id)  ON DELETE SET NULL,
  is_recurring  BOOLEAN     NOT NULL DEFAULT false,
  recur_rule    TEXT,
  created_by    UUID        REFERENCES auth.users(id)        ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;
GRANT ALL ON public.calendar_events TO service_role;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cal_events_select ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_insert ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_update ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_delete ON public.calendar_events;
CREATE POLICY cal_events_select ON public.calendar_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY cal_events_insert ON public.calendar_events
  FOR INSERT TO authenticated WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid());
CREATE POLICY cal_events_update ON public.calendar_events
  FOR UPDATE TO authenticated USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid());
CREATE POLICY cal_events_delete ON public.calendar_events
  FOR DELETE TO authenticated USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid());
CREATE INDEX IF NOT EXISTS idx_cal_events_start   ON public.calendar_events(start_at);
CREATE INDEX IF NOT EXISTS idx_cal_events_end     ON public.calendar_events(end_at);
CREATE INDEX IF NOT EXISTS idx_cal_events_type    ON public.calendar_events(type);
CREATE INDEX IF NOT EXISTS idx_cal_events_created ON public.calendar_events(created_by);

DROP TRIGGER IF EXISTS update_calendar_events_updated_at ON public.calendar_events;
CREATE TRIGGER update_calendar_events_updated_at
BEFORE UPDATE ON public.calendar_events
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ═════════ AI Ops tables ═════════
CREATE TABLE IF NOT EXISTS public.ai_moderation_flags (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  source_operation TEXT        NOT NULL,
  user_id          UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email      TEXT,
  pattern_matched  TEXT,
  message_excerpt  TEXT,
  session_id       UUID,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_moderation_flags TO authenticated;
GRANT ALL ON public.ai_moderation_flags TO service_role;
ALTER TABLE public.ai_moderation_flags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_moderation_flags_admin ON public.ai_moderation_flags;
CREATE POLICY ai_moderation_flags_admin ON public.ai_moderation_flags
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_mod_flags_created ON public.ai_moderation_flags(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_mod_flags_op      ON public.ai_moderation_flags(source_operation);

CREATE TABLE IF NOT EXISTS public.ai_prompt_versions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  function_name     TEXT        NOT NULL,
  prompt_key        TEXT        NOT NULL,
  version_label     TEXT        NOT NULL DEFAULT 'v1-live-snapshot',
  prompt_text       TEXT        NOT NULL,
  is_active_in_code BOOLEAN     NOT NULL DEFAULT true,
  notes             TEXT,
  created_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (function_name, prompt_key, version_label)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_prompt_versions TO authenticated;
GRANT ALL ON public.ai_prompt_versions TO service_role;
ALTER TABLE public.ai_prompt_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_prompt_versions_admin ON public.ai_prompt_versions;
CREATE POLICY ai_prompt_versions_admin ON public.ai_prompt_versions
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_prompt_versions_fn ON public.ai_prompt_versions(function_name);

CREATE TABLE IF NOT EXISTS public.ai_response_cache (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key       TEXT        NOT NULL UNIQUE,
  operation       TEXT        NOT NULL,
  payload_excerpt TEXT,
  response        JSONB       NOT NULL,
  hit_count       INTEGER     NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_hit_at     TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_response_cache TO authenticated;
GRANT ALL ON public.ai_response_cache TO service_role;
ALTER TABLE public.ai_response_cache ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_response_cache_admin ON public.ai_response_cache;
CREATE POLICY ai_response_cache_admin ON public.ai_response_cache
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_response_cache_op  ON public.ai_response_cache(operation);
CREATE INDEX IF NOT EXISTS idx_ai_response_cache_exp ON public.ai_response_cache(expires_at);

-- ═════════ scheduling_rules ═════════
CREATE TABLE IF NOT EXISTS public.scheduling_rules (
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
    AND optimizer_time_budget_ms > 0 AND optimizer_max_iterations > 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduling_rules TO authenticated;
GRANT ALL ON public.scheduling_rules TO service_role;
CREATE UNIQUE INDEX IF NOT EXISTS scheduling_rules_faculty_unique
  ON public.scheduling_rules (faculty_id) WHERE faculty_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS scheduling_rules_global_unique
  ON public.scheduling_rules ((faculty_id IS NULL)) WHERE faculty_id IS NULL;
ALTER TABLE public.scheduling_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "scheduling rules read by schedule viewers" ON public.scheduling_rules;
CREATE POLICY "scheduling rules read by schedule viewers"
ON public.scheduling_rules FOR SELECT TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','academic_council']::app_role[]));
DROP POLICY IF EXISTS "scheduling rules managed by super admin" ON public.scheduling_rules;
CREATE POLICY "scheduling rules managed by super admin"
ON public.scheduling_rules FOR ALL TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]));
DROP POLICY IF EXISTS "scheduling rules managed by own faculty dean vice_dean" ON public.scheduling_rules;
CREATE POLICY "scheduling rules managed by own faculty dean vice_dean"
ON public.scheduling_rules FOR ALL TO authenticated
USING (faculty_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id))
WITH CHECK (faculty_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id));
DROP TRIGGER IF EXISTS update_scheduling_rules_updated_at ON public.scheduling_rules;
CREATE TRIGGER update_scheduling_rules_updated_at
BEFORE UPDATE ON public.scheduling_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.scheduling_rules (faculty_id)
SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM public.scheduling_rules WHERE faculty_id IS NULL);

-- ═════════ group_schedule_configs curriculum link ═════════
ALTER TABLE public.group_schedule_configs
  ADD COLUMN IF NOT EXISTS curriculum_plan_id uuid REFERENCES public.curriculum_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_semester_number smallint;
DO $$ BEGIN
  ALTER TABLE public.group_schedule_configs
    ADD CONSTRAINT group_schedule_configs_curriculum_pair_check
    CHECK ((curriculum_plan_id IS NULL) = (curriculum_semester_number IS NULL));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ═════════ schedule_optimizer_runs ═════════
CREATE TABLE IF NOT EXISTS public.schedule_optimizer_runs (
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
  created_at                timestamptz NOT NULL DEFAULT now(),
  engine                    text NOT NULL DEFAULT 'local_search',
  solver_status             text
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_optimizer_runs TO authenticated;
GRANT ALL ON public.schedule_optimizer_runs TO service_role;
DO $$ BEGIN
  ALTER TABLE public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_engine_check CHECK (engine IN ('local_search','cpsat'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_solver_status_check
    CHECK (solver_status IS NULL OR solver_status IN ('OPTIMAL','FEASIBLE','INFEASIBLE','UNKNOWN','ERROR'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS idx_schedule_optimizer_runs_faculty_semester
  ON public.schedule_optimizer_runs (faculty_id, semester_id, created_at DESC);
ALTER TABLE public.schedule_optimizer_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "optimizer runs read by schedule viewers" ON public.schedule_optimizer_runs;
CREATE POLICY "optimizer runs read by schedule viewers"
ON public.schedule_optimizer_runs FOR SELECT TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','academic_council']::app_role[]));
DROP POLICY IF EXISTS "optimizer runs written by schedule managers" ON public.schedule_optimizer_runs;
CREATE POLICY "optimizer runs written by schedule managers"
ON public.schedule_optimizer_runs FOR INSERT TO authenticated
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]));