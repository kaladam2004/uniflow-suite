
-- Fix infinite recursion in user_roles RLS by using SECURITY DEFINER helpers
DROP POLICY IF EXISTS user_roles_select_dept_scope ON public.user_roles;

CREATE OR REPLACE FUNCTION public.current_user_dept_ids()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(array_agg(department_id), ARRAY[]::uuid[])
  FROM public.user_roles
  WHERE user_id = auth.uid() AND revoked_at IS NULL
    AND role = 'head_of_department' AND department_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.current_user_faculty_ids()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(array_agg(faculty_id), ARRAY[]::uuid[])
  FROM public.user_roles
  WHERE user_id = auth.uid() AND revoked_at IS NULL
    AND role IN ('dean','vice_dean') AND faculty_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.current_user_has_global_view()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND revoked_at IS NULL
      AND role IN ('rector','academic_council','registrar','super_admin')
  );
$$;

CREATE POLICY user_roles_select_dept_scope ON public.user_roles
FOR SELECT TO authenticated
USING (
  public.current_user_has_global_view()
  OR (department_id IS NOT NULL AND department_id = ANY(public.current_user_dept_ids()))
  OR (faculty_id IS NOT NULL AND faculty_id = ANY(public.current_user_faculty_ids()))
);
