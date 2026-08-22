-- ============================================================================
-- STRATEGIC TARGETS — барои Strategic Decision & Reporting Center-и Ректор.
-- Дар пойгоҳи додаҳо ягон ҷадвали ҳадафи стратегӣ вуҷуд надошт (санҷида
-- шуд); "Кадом KPI аз ҳадаф дур аст?" бе ин ҷадвал ҷавоб дода намешавад.
-- Ҳадафгузорӣ воқеан вазифаи Ректор аст (на маъмури амалиётӣ), бинобар
-- ин ректор ин ҷо ҳуқуқи навишт дорад — фарқ аз rating_periods/curriculum
-- ки дар онҳо ректор танҳо мушоҳидакунанда буд.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.strategic_targets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_key        TEXT NOT NULL CHECK (metric_key IN (
                       'avg_score', 'pass_rate', 'collection_rate',
                       'active_students', 'attrition_rate', 'publications'
                     )),
  scope_type        TEXT NOT NULL DEFAULT 'university' CHECK (scope_type IN ('university', 'faculty')),
  faculty_id        UUID REFERENCES public.faculties(id) ON DELETE CASCADE,
  academic_year_id  UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  target_value      NUMERIC NOT NULL,
  notes             TEXT,
  created_by        UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((scope_type = 'university' AND faculty_id IS NULL) OR (scope_type = 'faculty' AND faculty_id IS NOT NULL)),
  UNIQUE (metric_key, scope_type, faculty_id, academic_year_id)
);

ALTER TABLE public.strategic_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "st_select" ON public.strategic_targets FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','academic_council']::app_role[]));

CREATE POLICY "st_modify" ON public.strategic_targets FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE TRIGGER trg_st_updated BEFORE UPDATE ON public.strategic_targets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS ix_st_year ON public.strategic_targets(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_st_faculty ON public.strategic_targets(faculty_id);
