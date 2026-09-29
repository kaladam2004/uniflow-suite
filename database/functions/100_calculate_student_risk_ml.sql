-- Function/RPC 100: public.calculate_student_risk_ml
-- Source: migration 156 (20260914233152_ml_risk_out_of_distribution_guard.sql) — last of 3 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.calculate_student_risk_ml(p_student_id UUID, p_semester_id UUID)
RETURNS public.risk_level
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller      UUID := auth.uid();
  v_authorized  BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = p_student_id AND s.user_id = v_caller AND s.deleted_at IS NULL)
    OR public.has_any_role(v_caller, ARRAY['super_admin','rector','academic_council']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role]) AND ur.faculty_id = s.faculty_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role AND ur.department_id = s.department_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = 'curator'::public.app_role AND ur.group_id = s.group_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = v_caller
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
  INTO v_authorized;

  IF NOT v_authorized THEN
    RAISE EXCEPTION 'FORBIDDEN: шумо ҳуқуқи дидани хатари ин донишҷӯро надоред';
  END IF;

  RETURN public._calculate_student_risk_ml_core(p_student_id, p_semester_id);
END;
$$;
