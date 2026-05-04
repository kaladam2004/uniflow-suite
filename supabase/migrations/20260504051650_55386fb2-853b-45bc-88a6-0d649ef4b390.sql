CREATE OR REPLACE FUNCTION public.current_user_can_view_schedule_teacher(_teacher_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.schedule_lessons sl
    WHERE sl.teacher_id = _teacher_user_id
      AND public.current_user_can_view_curator_group(sl.group_id)
  )
  OR EXISTS (
    SELECT 1
    FROM public.teacher_loads tl
    WHERE tl.teacher_id = _teacher_user_id
      AND tl.deleted_at IS NULL
      AND public.current_user_can_view_curator_group(tl.group_id)
  );
$$;

DROP POLICY IF EXISTS profiles_select_curator_schedule_teachers ON public.profiles;
CREATE POLICY profiles_select_curator_schedule_teachers
ON public.profiles
FOR SELECT
TO authenticated
USING (public.current_user_can_view_schedule_teacher(user_id));

DROP POLICY IF EXISTS sl_select ON public.schedule_lessons;
CREATE POLICY sl_select
ON public.schedule_lessons
FOR SELECT
TO authenticated
USING (public.current_user_can_view_curator_group(group_id));

DROP POLICY IF EXISTS tl_select ON public.teacher_loads;
CREATE POLICY tl_select
ON public.teacher_loads
FOR SELECT
TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','registrar']::public.app_role[])
  OR EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.subjects sub ON sub.id = teacher_loads.subject_id
    WHERE ur.user_id = auth.uid()
      AND ur.revoked_at IS NULL
      AND ur.role = 'head_of_department'::public.app_role
      AND ur.department_id = sub.department_id
  )
  OR public.current_user_can_view_curator_group(group_id)
);

DROP POLICY IF EXISTS rt_select ON public.ratings;
CREATE POLICY rt_select
ON public.ratings
FOR SELECT
TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.current_user_can_view_curator_group(group_id)
  OR public.current_user_can_view_curator_student(student_id)
);

DROP POLICY IF EXISTS fr_select ON public.final_results;
CREATE POLICY fr_select
ON public.final_results
FOR SELECT
TO authenticated
USING (public.current_user_can_view_curator_student(student_id));