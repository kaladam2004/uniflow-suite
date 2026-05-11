DROP POLICY IF EXISTS quiz_sets_insert ON public.quiz_sets;
DROP POLICY IF EXISTS quiz_sets_update ON public.quiz_sets;
DROP POLICY IF EXISTS quiz_sets_delete ON public.quiz_sets;

CREATE POLICY quiz_sets_insert ON public.quiz_sets
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.has_any_role(auth.uid(), ARRAY['teacher','test_center_admin','exam_manager','head_of_department','academic_council','super_admin']::app_role[])
  );

CREATE POLICY quiz_sets_update ON public.quiz_sets
  FOR UPDATE TO authenticated
  USING (
    created_by = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager','head_of_department','academic_council']::app_role[])
  )
  WITH CHECK (
    created_by = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager','head_of_department','academic_council']::app_role[])
  );

CREATE POLICY quiz_sets_delete ON public.quiz_sets
  FOR DELETE TO authenticated
  USING (
    created_by = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
  );