-- ====================================================================
-- Fix Syllabus RLS Policies for vice_dean and academic_council
-- ====================================================================

-- 1. Drop existing syllabus policies
DROP POLICY IF EXISTS "syll_select" ON public.syllabi;
DROP POLICY IF EXISTS "syll_modify" ON public.syllabi;

-- 2. Re-create syll_select with academic_council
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

-- 3. Re-create syll_modify with vice_dean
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

-- 4. Drop existing syllabus_topics policies
DROP POLICY IF EXISTS "sytop_select" ON public.syllabus_topics;
DROP POLICY IF EXISTS "sytop_modify" ON public.syllabus_topics;

-- 5. Re-create sytop_select with academic_council
CREATE POLICY "sytop_select" ON public.syllabus_topics FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','academic_council']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
    OR true -- students can read topics
  )));

-- 6. Re-create sytop_modify with vice_dean
CREATE POLICY "sytop_modify" ON public.syllabus_topics FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
  )));

