-- Function/RPC 093: public.get_live_question_public
-- Source: migration 154 (20260913010000_live_quiz_sessions.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.get_live_question_public(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session public.live_sessions;
  v_question public.quiz_set_questions;
  v_payload jsonb;
  v_public_payload jsonb;
BEGIN
  SELECT * INTO v_session FROM public.live_sessions WHERE id = p_session_id;
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'Дарс ёфт нашуд';
  END IF;
  IF v_session.teacher_id <> auth.uid() AND NOT EXISTS (
    SELECT 1 FROM public.live_session_participants p
    JOIN public.students s ON s.id = p.student_id
    WHERE p.session_id = v_session.id AND s.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Дастрасӣ рад шуд';
  END IF;

  IF v_session.status = 'waiting' OR v_session.current_question_index < 0 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_question FROM public.quiz_set_questions
  WHERE quiz_set_id = v_session.quiz_set_id
  ORDER BY position
  OFFSET v_session.current_question_index LIMIT 1;

  IF v_question IS NULL THEN
    RETURN NULL;
  END IF;

  v_payload := v_question.payload;

  IF v_session.status = 'question' THEN
    IF v_question.question_type = 'mcq' THEN
      v_public_payload := jsonb_build_object('options', v_payload->'options');
    ELSIF v_question.question_type = 'drag_drop' AND v_payload->>'mode' = 'ordering' THEN
      SELECT jsonb_build_object(
        'mode', 'ordering',
        'items', (SELECT jsonb_agg(x ORDER BY random()) FROM jsonb_array_elements(v_payload->'correct_order') x)
      ) INTO v_public_payload;
    ELSIF v_question.question_type = 'drag_drop' AND v_payload->>'mode' = 'matching' THEN
      SELECT jsonb_build_object(
        'mode', 'matching',
        'lefts', (SELECT jsonb_agg(p->>'left') FROM jsonb_array_elements(v_payload->'pairs') p),
        'rights', (SELECT jsonb_agg(p->>'right' ORDER BY random()) FROM jsonb_array_elements(v_payload->'pairs') p)
      ) INTO v_public_payload;
    ELSE
      v_public_payload := '{}'::jsonb; -- true_false / short_answer: no options to reveal up front
    END IF;
  ELSE
    v_public_payload := v_payload; -- results/finished: safe to reveal
  END IF;

  RETURN jsonb_build_object(
    'id', v_question.id,
    'question_index', v_session.current_question_index,
    'question_type', v_question.question_type,
    'question_text', v_question.question_text,
    'payload', v_public_payload,
    'points', v_question.points,
    'revealed', v_session.status <> 'question',
    'time_per_question_sec', v_session.time_per_question_sec,
    'current_question_started_at', v_session.current_question_started_at
  );
END;
$$;
