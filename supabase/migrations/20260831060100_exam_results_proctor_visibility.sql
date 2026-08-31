-- ============================================================================
-- Extend exam_results visibility/modify rights to assigned exam_proctors.
--
-- exam_results RLS previously only granted access to: the student themselves
-- (via user_can_view_student), the exam's own examiner_id, and management
-- roles (super_admin/exam_manager/dean/vice_dean). A commission chair or
-- secretary assigned via exam_proctors — whose whole purpose is to
-- co-verify/enter results for an exam they didn't personally examine — had
-- no way to see or record those results. Plain 'proctor' assignees get read
-- access only (invigilation, not grading).
--
-- Isolated in its own migration (amends a live, sensitive policy) rather
-- than bundled with the purely-additive schema in the prior migration.
-- Idempotent: safe to paste twice.
-- ============================================================================

DROP POLICY IF EXISTS "er_select" ON public.exam_results;
CREATE POLICY "er_select" ON public.exam_results FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
  OR EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.exam_proctors ep WHERE ep.exam_id = exam_results.exam_id AND ep.teacher_id = auth.uid())
);

DROP POLICY IF EXISTS "er_modify" ON public.exam_results;
CREATE POLICY "er_modify" ON public.exam_results FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.exam_proctors ep
      WHERE ep.exam_id = exam_results.exam_id AND ep.teacher_id = auth.uid() AND ep.role IN ('chair','secretary')
    )
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.exam_proctors ep
      WHERE ep.exam_id = exam_results.exam_id AND ep.teacher_id = auth.uid() AND ep.role IN ('chair','secretary')
    )
  );
