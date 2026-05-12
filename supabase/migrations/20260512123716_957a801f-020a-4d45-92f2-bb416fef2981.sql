-- Allow heads of department, deans, and vice-deans to read user_roles within their scope
CREATE POLICY "user_roles_select_dept_scope"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  -- Own row already covered by existing policy, this adds scope-based access
  EXISTS (
    SELECT 1 FROM public.user_roles ur_me
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND (
        (ur_me.role = 'head_of_department' AND ur_me.department_id IS NOT NULL AND ur_me.department_id = user_roles.department_id)
        OR (ur_me.role IN ('dean','vice_dean') AND ur_me.faculty_id IS NOT NULL AND ur_me.faculty_id = user_roles.faculty_id)
        OR (ur_me.role IN ('rector','academic_council','registrar'))
      )
  )
);