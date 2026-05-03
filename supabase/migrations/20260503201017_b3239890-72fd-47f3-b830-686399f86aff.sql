DROP POLICY IF EXISTS user_roles_dean_manage_curators ON public.user_roles;

CREATE OR REPLACE FUNCTION public.current_user_can_manage_curator_group(_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.groups g
    JOIN public.user_roles ur
      ON ur.user_id = auth.uid()
     AND ur.revoked_at IS NULL
     AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
     AND ur.faculty_id = g.faculty_id
    WHERE g.id = _group_id
      AND g.deleted_at IS NULL
  );
$$;

CREATE POLICY user_roles_dean_manage_curators
ON public.user_roles
FOR ALL
TO authenticated
USING (
  role = 'curator'::public.app_role
  AND group_id IS NOT NULL
  AND public.current_user_can_manage_curator_group(group_id)
)
WITH CHECK (
  role = 'curator'::public.app_role
  AND group_id IS NOT NULL
  AND public.current_user_can_manage_curator_group(group_id)
);