
CREATE OR REPLACE FUNCTION public.is_dorm_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id AND ur.revoked_at IS NULL
      AND ur.role = 'dormitory_manager'::app_role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_dorm_staff(uuid) FROM anon;

CREATE POLICY "dorm_staff_view_students"
ON public.students FOR SELECT TO authenticated
USING (public.is_dorm_staff(auth.uid()));

CREATE POLICY "dorm_staff_view_student_profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  public.is_dorm_staff(auth.uid())
  AND EXISTS (SELECT 1 FROM public.students s WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL)
);

CREATE POLICY "dorm_staff_view_groups"
ON public.groups FOR SELECT TO authenticated
USING (public.is_dorm_staff(auth.uid()) AND deleted_at IS NULL);
