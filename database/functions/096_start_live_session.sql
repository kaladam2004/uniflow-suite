-- Function/RPC 096: public.start_live_session
-- Source: migration 154 (20260913010000_live_quiz_sessions.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.start_live_session(p_quiz_set_id uuid)
RETURNS public.live_sessions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_quiz public.quiz_sets;
  v_code text;
  v_session public.live_sessions;
  v_total int;
  v_alphabet text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  i int;
  v_attempt int := 0;
BEGIN
  SELECT * INTO v_quiz FROM public.quiz_sets WHERE id = p_quiz_set_id;
  IF v_quiz IS NULL THEN
    RAISE EXCEPTION 'Тест ёфт нашуд';
  END IF;
  IF v_quiz.created_by <> auth.uid() AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Шумо ин тестро эҷод накардаед';
  END IF;
  IF v_quiz.status <> 'published' THEN
    RAISE EXCEPTION 'Тест бояд аввал нашр шавад';
  END IF;

  SELECT count(*) INTO v_total FROM public.quiz_set_questions WHERE quiz_set_id = p_quiz_set_id;
  IF v_total = 0 THEN
    RAISE EXCEPTION 'Тест ҳеҷ савол надорад';
  END IF;

  LOOP
    v_attempt := v_attempt + 1;
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    END LOOP;
    BEGIN
      INSERT INTO public.live_sessions (quiz_set_id, teacher_id, session_code, total_questions, time_per_question_sec)
      VALUES (p_quiz_set_id, auth.uid(), v_code, v_total, 30)
      RETURNING * INTO v_session;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 8 THEN
        RAISE EXCEPTION 'Рамзи такрорнашаванда сохта нашуд — бори дигар кӯшиш кунед';
      END IF;
    END;
  END LOOP;

  RETURN v_session;
END;
$$;
