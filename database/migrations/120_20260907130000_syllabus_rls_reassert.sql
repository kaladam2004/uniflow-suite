-- The live-audit pass for this session found `/academic-council/syllabi`
-- backend-broken: an academic_council JWT gets zero rows from `syllabi`
-- even though 292 real rows exist and dean/hod/teacher tokens see them
-- fine. Migration 20260424000001_update_syllabus_rls.sql already contains
-- the correct policy (academic_council included in syll_select/sytop_select)
-- — but the live database still behaves as if only the earlier, narrower
-- policy from 20260420000001_part1_profiles_and_core_business.sql is in
-- effect, meaning 20260424000001 was apparently never actually applied to
-- this environment. Rather than debug why, this re-asserts the exact same
-- idempotent DROP+CREATE so it converges regardless of what's currently
-- live. Byte-for-byte the same policy logic as 20260424000001 — no new
-- access is being granted here beyond what that migration already intended.
DROP POLICY IF EXISTS "syll_select" ON public.syllabi;
CREATE POLICY "syll_select" ON public.syllabi FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','academic_council']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role IN ('student','curator')
        AND ur.group_id = syllabi.group_id
    )
  );

DROP POLICY IF EXISTS "syll_modify" ON public.syllabi;
CREATE POLICY "syll_modify" ON public.syllabi FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
        AND tl.status = 'confirmed'
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "sytop_select" ON public.syllabus_topics;
CREATE POLICY "sytop_select" ON public.syllabus_topics FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','academic_council']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
    OR true -- students/curators can read topics of a syllabus they can already see via syll_select's group scoping
  )));

DROP POLICY IF EXISTS "sytop_modify" ON public.syllabus_topics;
CREATE POLICY "sytop_modify" ON public.syllabus_topics FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
  )));
