-- ============================================================
-- SMART UMS — RLS Hardening
-- Маҳдуд кардани дастрасӣ ба маълумоти муаллимон
-- ============================================================

-- 1. teacher_awards (taw)
DROP POLICY IF EXISTS "taw_select" ON public.teacher_awards;
CREATE POLICY "taw_select" ON public.teacher_awards FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_profiles tp 
      WHERE tp.id = teacher_id 
        AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department','registrar']::app_role[]))
    )
  );

-- 2. teacher_skills (tsk)
DROP POLICY IF EXISTS "tsk_select" ON public.teacher_skills;
CREATE POLICY "tsk_select" ON public.teacher_skills FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_profiles tp 
      WHERE tp.id = teacher_id 
        AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department','registrar']::app_role[]))
    )
  );

-- 3. teacher_languages (tla)
DROP POLICY IF EXISTS "tla_select" ON public.teacher_languages;
CREATE POLICY "tla_select" ON public.teacher_languages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_profiles tp 
      WHERE tp.id = teacher_id 
        AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department','registrar']::app_role[]))
    )
  );

-- 4. teacher_links (tlk)
DROP POLICY IF EXISTS "tlk_select" ON public.teacher_links;
CREATE POLICY "tlk_select" ON public.teacher_links FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_profiles tp 
      WHERE tp.id = teacher_id 
        AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department','registrar']::app_role[]))
    )
  );

-- 5. Audit logs visibility (re-verify)
-- Rector should only see audit logs related to their university/broad actions, 
-- but generic policy exists. Let's keep it as is unless requested otherwise.
