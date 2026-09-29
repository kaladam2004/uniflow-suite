-- Function/RPC 094: public.increment_live_participant_score
-- Source: migration 154 (20260913010000_live_quiz_sessions.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.increment_live_participant_score(p_participant_id uuid, p_points int, p_correct boolean)
RETURNS public.live_session_participants
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant public.live_session_participants;
BEGIN
  UPDATE public.live_session_participants
  SET score = score + p_points,
      correct_count = correct_count + (p_correct)::int
  WHERE id = p_participant_id
  RETURNING * INTO v_participant;

  IF v_participant IS NULL THEN
    RAISE EXCEPTION 'Иштирокчӣ ёфт нашуд';
  END IF;

  RETURN v_participant;
END;
$$;
