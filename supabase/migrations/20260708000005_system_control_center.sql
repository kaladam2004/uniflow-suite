-- ════════════════════════════════════════════════════════════════════════
-- System Control Center — RLS fix, health RPC, seed new real settings keys
-- (idempotent — safe to re-run)
-- ════════════════════════════════════════════════════════════════════════

-- ── 1. Fix system_settings RLS ──────────────────────────────────────────
-- A later migration's "CREATE TABLE IF NOT EXISTS" was a no-op for columns
-- (table already existed) but its policy DDL still ran, silently replacing
-- the original super_admin/rector-only SELECT policy with USING (true) —
-- making this table readable by ANY authenticated user. Restoring the
-- intended policy; ALL/modify stays super_admin-only throughout.
DROP POLICY IF EXISTS ss_select ON public.system_settings;
CREATE POLICY ss_select ON public.system_settings
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::public.app_role[]));

DROP POLICY IF EXISTS ss_modify ON public.system_settings;
CREATE POLICY ss_modify ON public.system_settings
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- ── 2. Seed new real settings keys ──────────────────────────────────────
INSERT INTO public.system_settings (key, value, description) VALUES
  ('maintenance_mode',  '{"enabled": false}', 'Ҳангоми фаъол будан, дастрасӣ ба система танҳо барои Супер-админ мемонад (татбиқ дар ProtectedRoute)'),
  ('registration_open', '{"enabled": true}',  'Байрақи бақайдгирии донишҷӯён — то ҳол ба ягон workflow пайваст нашудааст')
ON CONFLICT (key) DO NOTHING;

-- ── 3. Real system health RPC ────────────────────────────────────────────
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

GRANT EXECUTE ON FUNCTION public.get_system_health_stats() TO authenticated;
