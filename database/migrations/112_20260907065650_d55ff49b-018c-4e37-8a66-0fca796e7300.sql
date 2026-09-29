
DROP POLICY IF EXISTS "dorm_staff_view_student_profiles" ON public.profiles;

CREATE POLICY "dorm_staff_view_student_profiles"
ON public.profiles FOR SELECT TO authenticated
USING (public.is_dorm_staff(auth.uid()));
