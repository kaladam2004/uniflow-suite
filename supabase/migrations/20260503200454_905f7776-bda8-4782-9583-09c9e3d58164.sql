-- Fix infinite recursion: rewrite dean curator-management policy without self-referencing subquery
DROP POLICY IF EXISTS user_roles_dean_manage_curators ON public.user_roles;

CREATE OR REPLACE FUNCTION public.current_user_is_dean_of_faculty(_faculty_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND revoked_at IS NULL
      AND role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
      AND faculty_id = _faculty_id
  );
$$;

CREATE POLICY user_roles_dean_manage_curators
ON public.user_roles
FOR ALL
TO authenticated
USING (
  role = 'curator'::app_role
  AND group_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = user_roles.group_id
      AND public.current_user_is_dean_of_faculty(g.faculty_id)
  )
)
WITH CHECK (
  role = 'curator'::app_role
  AND group_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = user_roles.group_id
      AND public.current_user_is_dean_of_faculty(g.faculty_id)
  )
);