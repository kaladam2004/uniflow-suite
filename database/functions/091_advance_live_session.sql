-- Function/RPC 091: public.advance_live_session
-- Source: migration 154 (20260913010000_live_quiz_sessions.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.advance_live_session(p_session_id uuid, p_index int, p_status public.live_session_status)
RETURNS public.live_sessions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session public.live_sessions;
BEGIN
  SELECT * INTO v_session FROM public.live_sessions WHERE id = p_session_id;
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'Дарс ёфт нашуд';
  END IF;
  IF v_session.teacher_id <> auth.uid() AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Танҳо омӯзгори дарс метавонад идора кунад';
  END IF;
  IF v_session.status = 'finished' THEN
    RAISE EXCEPTION 'Дарс аллакай хотима ёфтааст';
  END IF;

  UPDATE public.live_sessions
  SET status = p_status,
      current_question_index = p_index,
      current_question_started_at = CASE WHEN p_status = 'question' THEN now() ELSE current_question_started_at END
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;
