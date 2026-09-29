-- ============================================================================
-- Васеъ кардани strategic_targets то сатҳи кафедра
--
-- 20260714000001_strategic_targets.sql аллакай дар Supabase-и зинда
-- иҷро шудааст (тасдиқ аз корбар) — аз ин рӯ ин ҷо ҳамон файлро таҳрир
-- НАМЕКУНЕМ, балки ALTER TABLE-и иловагӣ месозем. Номи constraint-ҳои
-- худкор-сохташудаи Postgres-ро тахмин намекунем — тавассути pg_constraint
-- меёбем ва бехатар нест мекунем.
-- ============================================================================

ALTER TABLE public.strategic_targets ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE;

DO $$
DECLARE con RECORD;
BEGIN
  FOR con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.strategic_targets'::regclass AND contype IN ('c', 'u')
  LOOP
    EXECUTE format('ALTER TABLE public.strategic_targets DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

ALTER TABLE public.strategic_targets
  ADD CONSTRAINT strategic_targets_scope_type_check CHECK (scope_type IN ('university', 'faculty', 'department')),
  ADD CONSTRAINT strategic_targets_scope_shape_check CHECK (
    (scope_type = 'university' AND faculty_id IS NULL AND department_id IS NULL) OR
    (scope_type = 'faculty' AND faculty_id IS NOT NULL AND department_id IS NULL) OR
    (scope_type = 'department' AND department_id IS NOT NULL)
  ),
  ADD CONSTRAINT strategic_targets_unique_key UNIQUE (metric_key, scope_type, faculty_id, department_id, academic_year_id);

DROP POLICY IF EXISTS st_select ON public.strategic_targets;
CREATE POLICY st_select ON public.strategic_targets FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','academic_council']::app_role[]));
