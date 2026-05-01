-- Allow staff who manage schedules to see teacher profiles (names only via this same policy).
-- Adds an additional OR clause to the existing profiles_select_refined policy by replacing it.

DROP POLICY IF EXISTS profiles_select_refined ON public.profiles;

CREATE POLICY profiles_select_refined
ON public.profiles
FOR SELECT
USING (
  (auth.uid() = user_id)
  OR has_any_role(auth.uid(), ARRAY['super_admin'::app_role, 'rector'::app_role, 'registrar'::app_role, 'academic_council'::app_role, 'exam_manager'::app_role])
  -- Dean / vice-dean: see anyone with a role at the same faculty
  OR (EXISTS (
    SELECT 1 FROM user_roles ur_me
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
      AND ur_me.faculty_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM user_roles ur_them
        WHERE ur_them.user_id = profiles.user_id
          AND ur_them.faculty_id = ur_me.faculty_id
      )
  ))
  -- Head of department: same department members
  OR (EXISTS (
    SELECT 1 FROM user_roles ur_me
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'head_of_department'::app_role
      AND ur_me.department_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM user_roles ur_them
        WHERE ur_them.user_id = profiles.user_id
          AND ur_them.department_id = ur_me.department_id
      )
  ))
  -- Dean / vice-dean: see students of same faculty
  OR (EXISTS (
    SELECT 1 FROM user_roles ur_me
    JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
      AND ur_me.faculty_id = s.faculty_id
  ))
  -- HOD: see students of same department
  OR (EXISTS (
    SELECT 1 FROM user_roles ur_me
    JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'head_of_department'::app_role
      AND ur_me.department_id = s.department_id
  ))
  -- Curator: see students of own group
  OR (EXISTS (
    SELECT 1 FROM user_roles ur_me
    JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'curator'::app_role
      AND ur_me.group_id = s.group_id
  ))
  -- Teacher: see students of groups they teach
  OR (EXISTS (
    SELECT 1 FROM students s
    JOIN teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
    WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL
  ))
  -- NEW: Schedule managers (dean / vice_dean / HOD) need to see ALL teacher profiles
  -- to assign them to lessons. Limited to users who actually hold the 'teacher' role.
  OR (
    has_any_role(auth.uid(), ARRAY['dean'::app_role, 'vice_dean'::app_role, 'head_of_department'::app_role])
    AND EXISTS (
      SELECT 1 FROM user_roles ur_t
      WHERE ur_t.user_id = profiles.user_id
        AND ur_t.role = 'teacher'::app_role
        AND ur_t.revoked_at IS NULL
    )
  )
);
