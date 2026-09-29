-- Allow dean/vice_dean to read profiles of students in their faculty,
-- and head_of_department to read profiles of students in their department.
DROP POLICY IF EXISTS profiles_select_refined ON public.profiles;

CREATE POLICY profiles_select_refined ON public.profiles
FOR SELECT
USING (
  auth.uid() = user_id
  OR has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','academic_council','exam_manager']::app_role[])
  -- staff scoped via user_roles (existing behavior)
  OR EXISTS (
    SELECT 1 FROM user_roles ur_me
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role IN ('dean','vice_dean')
      AND ur_me.faculty_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM user_roles ur_them
        WHERE ur_them.user_id = profiles.user_id
          AND ur_them.faculty_id = ur_me.faculty_id
      )
  )
  OR EXISTS (
    SELECT 1 FROM user_roles ur_me
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'head_of_department'
      AND ur_me.department_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM user_roles ur_them
        WHERE ur_them.user_id = profiles.user_id
          AND ur_them.department_id = ur_me.department_id
      )
  )
  -- NEW: dean/vice_dean can see student profiles in their faculty
  OR EXISTS (
    SELECT 1
    FROM user_roles ur_me
    JOIN public.students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role IN ('dean','vice_dean')
      AND ur_me.faculty_id = s.faculty_id
  )
  -- NEW: head_of_department can see student profiles in their department
  OR EXISTS (
    SELECT 1
    FROM user_roles ur_me
    JOIN public.students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'head_of_department'
      AND ur_me.department_id = s.department_id
  )
  -- NEW: curator can see student profiles in their group
  OR EXISTS (
    SELECT 1
    FROM user_roles ur_me
    JOIN public.students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
    WHERE ur_me.user_id = auth.uid()
      AND ur_me.revoked_at IS NULL
      AND ur_me.role = 'curator'
      AND ur_me.group_id = s.group_id
  )
  -- NEW: teacher can see profiles of students in groups they teach
  OR EXISTS (
    SELECT 1
    FROM public.students s
    JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
    WHERE s.user_id = profiles.user_id
      AND s.deleted_at IS NULL
  )
);