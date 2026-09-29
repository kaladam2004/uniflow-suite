-- Function/RPC 076: public.current_user_can_view_curator_group
-- Source: migration 114 (20260907070058_e667f693-a08e-4050-af6f-0b479962987e.sql) — last of 3 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_group(_group_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    public.is_dorm_staff(auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','academic_council','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role AND ur.group_id = _group_id
    )
    OR EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role]) AND ur.faculty_id = g.faculty_id
      WHERE g.id = _group_id AND g.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role AND ur.department_id = s.department_id
      WHERE s.group_id = _group_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.teacher_id = auth.uid() AND tl.group_id = _group_id AND tl.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.user_id = auth.uid() AND s.group_id = _group_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      JOIN public.students s ON s.id = ps.student_id
      WHERE pp.user_id = auth.uid() AND s.group_id = _group_id AND s.deleted_at IS NULL AND pp.deleted_at IS NULL
    );
$function$;
