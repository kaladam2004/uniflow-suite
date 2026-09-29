-- ============================================================
-- Fix: infinite recursion in Smart Live RLS policies
-- ============================================================
-- live_sessions_select's participant check queried
-- live_session_participants directly, whose OWN lsp_select policy
-- queried back into live_sessions — Postgres re-applies each table's
-- RLS on every reference inside another table's policy, so this pair
-- formed a genuine infinite cycle (confirmed live:
-- "infinite recursion detected in policy for relation live_sessions",
-- error 42P17, and reproduced/fixed against a real local Postgres
-- before writing this).
--
-- Fix: move both cross-table checks into small SECURITY DEFINER
-- functions. A SECURITY DEFINER function (owned by the migration
-- role, which has BYPASSRLS in Supabase) does not re-trigger RLS on
-- the tables it queries internally, so calling it FROM one table's
-- policy to check another table no longer recurses — the exact
-- mechanism already relied on by start_live_session/join_live_session
-- etc., just applied to the two SELECT policies that referenced each
-- other directly instead of through a function.

CREATE OR REPLACE FUNCTION public.is_live_session_participant(p_session_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.live_session_participants p
    JOIN public.students s ON s.id = p.student_id
    WHERE p.session_id = p_session_id AND s.user_id = p_user_id
  );
$$;
GRANT EXECUTE ON FUNCTION public.is_live_session_participant(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_live_session_teacher(p_session_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.live_sessions WHERE id = p_session_id AND teacher_id = p_user_id);
$$;
GRANT EXECUTE ON FUNCTION public.is_live_session_teacher(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "live_sessions_select" ON public.live_sessions;
CREATE POLICY "live_sessions_select" ON public.live_sessions FOR SELECT TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR public.is_live_session_participant(live_sessions.id, auth.uid())
);

DROP POLICY IF EXISTS "lsp_select" ON public.live_session_participants;
CREATE POLICY "lsp_select" ON public.live_session_participants FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR public.is_live_session_teacher(live_session_participants.session_id, auth.uid())
  OR public.is_live_session_participant(live_session_participants.session_id, auth.uid())
);

DROP POLICY IF EXISTS "lsa_select" ON public.live_session_answers;
CREATE POLICY "lsa_select" ON public.live_session_answers FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR public.is_live_session_teacher(live_session_answers.session_id, auth.uid())
);
