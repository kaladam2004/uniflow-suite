-- Function/RPC 098: public.is_live_session_teacher
-- Source: migration 155 (20260913020000_fix_live_sessions_rls_recursion.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.is_live_session_teacher(p_session_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.live_sessions WHERE id = p_session_id AND teacher_id = p_user_id);
$$;
