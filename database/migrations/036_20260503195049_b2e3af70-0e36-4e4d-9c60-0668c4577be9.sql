-- Allow dean/vice_dean to assign/revoke curator role for groups in their faculty
CREATE POLICY "user_roles_dean_manage_curators"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  role = 'curator'::public.app_role
  AND group_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.groups g
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
    WHERE g.id = user_roles.group_id
      AND ur.role IN ('dean'::public.app_role, 'vice_dean'::public.app_role)
      AND ur.faculty_id = g.faculty_id
  )
)
WITH CHECK (
  role = 'curator'::public.app_role
  AND group_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.groups g
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
    WHERE g.id = user_roles.group_id
      AND ur.role IN ('dean'::public.app_role, 'vice_dean'::public.app_role)
      AND ur.faculty_id = g.faculty_id
  )
);