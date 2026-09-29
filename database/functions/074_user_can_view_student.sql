-- Function/RPC 074: public.user_can_view_student
-- Source: migration 113 (20260907065812_62c520a0-c3fe-4f57-a16c-b998d52047fb.sql) — last of 4 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.user_can_view_student(_student_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    public.is_dorm_staff(auth.uid())
    OR public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = _student_id AND s.user_id = auth.uid() AND s.deleted_at IS NULL
    )
    OR public.has_any_role(auth.uid(), ARRAY['rector','registrar','academic_council','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role]) AND ur.faculty_id = s.faculty_id
      WHERE s.id = _student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = 'head_of_department'::public.app_role AND ur.department_id = s.department_id
      WHERE s.id = _student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid() AND tl.deleted_at IS NULL
      WHERE s.id = _student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role AND ur.group_id = s.group_id
      WHERE s.id = _student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      WHERE pp.user_id = auth.uid() AND ps.student_id = _student_id AND pp.deleted_at IS NULL
    );
$function$;
