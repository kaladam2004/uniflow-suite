-- ============================================================
-- SMART UMS — RLS Refinement for Schedule Lessons
-- ============================================================

-- 1. schedule_lessons: Tighten SELECT access
DROP POLICY IF EXISTS "sl_select" ON public.schedule_lessons;
CREATE POLICY "sl_select" ON public.schedule_lessons FOR SELECT TO authenticated
  USING (
    -- Teachers see their own lessons
    teacher_id = auth.uid() 
    -- Admins and academic staff see everything
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','exam_manager']::app_role[])
    -- Students see lessons for their group
    OR EXISTS (
      SELECT 1 FROM public.students s 
      WHERE s.group_id = schedule_lessons.group_id 
        AND s.user_id = auth.uid()
    )
  );

-- 2. schedule_lessons: Restrict INSERT/UPDATE/DELETE to admins and vice_deans
DROP POLICY IF EXISTS "sl_modify" ON public.schedule_lessons;
CREATE POLICY "sl_modify" ON public.schedule_lessons FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','vice_dean','registrar']::app_role[])
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','vice_dean','registrar']::app_role[])
  );

-- 3. Ensure lesson_instances also has proper RLS (linking to schedule_lessons)
DROP POLICY IF EXISTS "li_select" ON public.lesson_instances;
CREATE POLICY "li_select" ON public.lesson_instances FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.schedule_lessons sl 
      WHERE sl.id = schedule_lesson_id 
        AND (
          sl.teacher_id = auth.uid()
          OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department']::app_role[])
          OR EXISTS (SELECT 1 FROM public.students s WHERE s.group_id = sl.group_id AND s.user_id = auth.uid())
        )
    )
  );
