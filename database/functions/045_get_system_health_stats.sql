-- Function/RPC 045: public.get_system_health_stats
-- Source: migration 062 (20260708000005_system_control_center.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.get_system_health_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.current_user_is_super_admin() THEN
    RAISE EXCEPTION 'Иҷозат нест: танҳо Супер-админ' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'db_size_bytes',       pg_database_size(current_database()),
    'db_size_pretty',      pg_size_pretty(pg_database_size(current_database())),
    'table_counts', jsonb_build_object(
      'profiles',           (SELECT count(*) FROM public.profiles),
      'students',            (SELECT count(*) FROM public.students),
      'user_roles',           (SELECT count(*) FROM public.user_roles WHERE revoked_at IS NULL),
      'groups',                (SELECT count(*) FROM public.groups),
      'faculties',               (SELECT count(*) FROM public.faculties),
      'schedule_lessons',         (SELECT count(*) FROM public.schedule_lessons),
      'student_contracts',         (SELECT count(*) FROM public.student_contracts),
      'audit_logs',                 (SELECT count(*) FROM public.audit_logs)
    ),
    'checked_at', now()
  ) INTO v_result;

  RETURN v_result;
END;
$$;
