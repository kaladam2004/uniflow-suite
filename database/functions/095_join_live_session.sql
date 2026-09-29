-- Function/RPC 095: public.join_live_session
-- Source: migration 154 (20260913010000_live_quiz_sessions.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.join_live_session(p_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session public.live_sessions;
  v_student public.students;
  v_participant public.live_session_participants;
  v_display_name text;
BEGIN
  SELECT * INTO v_session FROM public.live_sessions WHERE session_code = upper(trim(p_code));
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'Рамз нодуруст аст';
  END IF;
  IF v_session.status = 'finished' THEN
    RAISE EXCEPTION 'Ин дарси зинда аллакай хотима ёфтааст';
  END IF;

  SELECT s.* INTO v_student FROM public.students s WHERE s.user_id = auth.uid();
  IF v_student IS NULL THEN
    RAISE EXCEPTION 'Профили донишҷӯ ёфт нашуд';
  END IF;

  SELECT NULLIF(trim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), '')
    INTO v_display_name
  FROM public.profiles p WHERE p.user_id = auth.uid();

  INSERT INTO public.live_session_participants (session_id, student_id, display_name)
  VALUES (v_session.id, v_student.id, COALESCE(v_display_name, 'Донишҷӯ'))
  ON CONFLICT (session_id, student_id) DO NOTHING;

  SELECT * INTO v_participant FROM public.live_session_participants
  WHERE session_id = v_session.id AND student_id = v_student.id;

  IF v_participant.kicked THEN
    RAISE EXCEPTION 'Шумо аз ин дарс хориҷ карда шудаед';
  END IF;

  RETURN jsonb_build_object('session', to_jsonb(v_session), 'participant', to_jsonb(v_participant));
END;
$$;
