-- Curator permission helpers and RLS fixes for journal, schedule, ratings

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_group(_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','academic_council','exam_manager']::public.app_role[])
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role
        AND ur.group_id = _group_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.groups g
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
       AND ur.faculty_id = g.faculty_id
      WHERE g.id = _group_id
        AND g.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role
       AND ur.department_id = s.department_id
      WHERE s.group_id = _group_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.teacher_loads tl
      WHERE tl.teacher_id = auth.uid()
        AND tl.group_id = _group_id
        AND tl.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.user_id = auth.uid()
        AND s.group_id = _group_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      JOIN public.students s ON s.id = ps.student_id
      WHERE pp.user_id = auth.uid()
        AND s.group_id = _group_id
        AND s.deleted_at IS NULL
        AND pp.deleted_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_student(_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    WHERE s.id = _student_id
      AND s.deleted_at IS NULL
      AND public.current_user_can_view_curator_group(s.group_id)
  );
$$;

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
  );
$$;

CREATE OR REPLACE FUNCTION public.user_can_view_group_schedule(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_can_view_curator_group(p_group_id);
$$;

DROP POLICY IF EXISTS sl_select ON public.schedule_lessons;
CREATE POLICY sl_select
ON public.schedule_lessons
FOR SELECT
TO authenticated
USING (public.user_can_view_group_schedule(group_id));

DROP POLICY IF EXISTS rt_select ON public.ratings;
CREATE POLICY rt_select
ON public.ratings
FOR SELECT
TO authenticated
USING (
  public.user_can_view_student(student_id)
  OR teacher_id = auth.uid()
  OR public.current_user_can_view_curator_group(group_id)
);

DROP POLICY IF EXISTS fr_select ON public.final_results;
CREATE POLICY fr_select
ON public.final_results
FOR SELECT
TO authenticated
USING (
  public.user_can_view_student(student_id)
  OR public.current_user_can_view_curator_student(student_id)
);

DROP POLICY IF EXISTS profiles_select_curator_schedule_teachers ON public.profiles;
CREATE POLICY profiles_select_curator_schedule_teachers
ON public.profiles
FOR SELECT
TO authenticated
USING (public.current_user_can_view_schedule_teacher(user_id));