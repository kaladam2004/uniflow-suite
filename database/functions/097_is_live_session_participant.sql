-- Function/RPC 097: public.is_live_session_participant
-- Source: migration 155 (20260913020000_fix_live_sessions_rls_recursion.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.is_live_session_participant(p_session_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.live_session_participants p
    JOIN public.students s ON s.id = p.student_id
    WHERE p.session_id = p_session_id AND s.user_id = p_user_id
  );
$$;
