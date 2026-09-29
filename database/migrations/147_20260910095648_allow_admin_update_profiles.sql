-- Allow super_admin, registrar, and dean to UPDATE and INSERT into profiles
DROP POLICY IF EXISTS "profiles_modify" ON public.profiles;

CREATE POLICY "profiles_modify" ON public.profiles
  FOR ALL
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[])
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[])
  );

-- Allow super_admin, registrar, and dean to UPDATE and INSERT into student_family_info
DROP POLICY IF EXISTS "student_family_info_modify" ON public.student_family_info;

CREATE POLICY "student_family_info_modify" ON public.student_family_info
  FOR ALL
  TO authenticated
  USING (
    student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[])
  )
  WITH CHECK (
    student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[])
  );
