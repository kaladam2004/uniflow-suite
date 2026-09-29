-- ============================================================
-- Smart Live — real-time Kahoot-style quiz sessions
-- ============================================================
-- Teacher starts a live session from one of their own published
-- quiz_sets; a 6-char join code is generated server-side (inside
-- start_live_session, not client Math.random() — this and every
-- other design choice below intentionally departs from the sibling
-- Smart Kids project's original "Live Lesson" implementation where
-- that same gap was found and flagged by its own audit). Students
-- join by code, questions are pushed one at a time, and the answer
-- key is never sent to the student's browser while a question is
-- still live — get_live_question_public() strips it, revealing the
-- full payload only once the teacher moves the session to 'results'.
-- All writes go through SECURITY DEFINER functions; no table below
-- grants direct INSERT/UPDATE to authenticated.

DO $$ BEGIN
  CREATE TYPE public.live_session_status AS ENUM ('waiting', 'question', 'results', 'finished');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ===== TABLES =====
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_set_id                  UUID NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  teacher_id                   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_code                 TEXT NOT NULL UNIQUE,
  status                       public.live_session_status NOT NULL DEFAULT 'waiting',
  current_question_index       INTEGER NOT NULL DEFAULT -1,
  current_question_started_at  TIMESTAMPTZ,
  time_per_question_sec        INTEGER NOT NULL DEFAULT 30,
  total_questions              INTEGER NOT NULL DEFAULT 0,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at                  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_live_sessions_teacher ON public.live_sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_code ON public.live_sessions(session_code);

CREATE TABLE IF NOT EXISTS public.live_session_participants (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL,
  score         INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  kicked        BOOLEAN NOT NULL DEFAULT false,
  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(session_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_lsp_session ON public.live_session_participants(session_id);

CREATE TABLE IF NOT EXISTS public.live_session_answers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  participant_id    UUID NOT NULL REFERENCES public.live_session_participants(id) ON DELETE CASCADE,
  question_id       UUID NOT NULL REFERENCES public.quiz_set_questions(id) ON DELETE CASCADE,
  question_index    INTEGER NOT NULL,
  answer_payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_correct        BOOLEAN NOT NULL DEFAULT false,
  points_earned     INTEGER NOT NULL DEFAULT 0,
  response_time_ms  INTEGER,
  answered_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(session_id, participant_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_lsa_session ON public.live_session_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_lsa_participant ON public.live_session_answers(participant_id);

-- ===== RLS — SELECT only; every write goes through a function below =====
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_session_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_session_answers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "live_sessions_select" ON public.live_sessions;
CREATE POLICY "live_sessions_select" ON public.live_sessions FOR SELECT TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR EXISTS (
    SELECT 1 FROM public.live_session_participants p
    JOIN public.students s ON s.id = p.student_id
    WHERE p.session_id = live_sessions.id AND s.user_id = auth.uid()
  )
);

-- Any joined participant can see the rest of the roster for their own
-- session (name/score/correct_count only, no answers) — the live
-- leaderboard needs this; it's the same "room members see each other"
-- shape as a Kahoot/Quizizz lobby, not a privacy-sensitive read.
DROP POLICY IF EXISTS "lsp_select" ON public.live_session_participants;
CREATE POLICY "lsp_select" ON public.live_session_participants FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR EXISTS (SELECT 1 FROM public.live_sessions ls WHERE ls.id = live_session_participants.session_id AND ls.teacher_id = auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.live_session_participants me
    JOIN public.students s ON s.id = me.student_id
    WHERE me.session_id = live_session_participants.session_id AND s.user_id = auth.uid()
  )
);

-- Students never query this table directly — their own feedback comes back
-- as grade-live-answer's return value, not a row read. Only the host/admin
-- can browse it (matches Smart Kids' own hardened P1 choice).
DROP POLICY IF EXISTS "lsa_select" ON public.live_session_answers;
CREATE POLICY "lsa_select" ON public.live_session_answers FOR SELECT TO authenticated
USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
  OR EXISTS (SELECT 1 FROM public.live_sessions ls WHERE ls.id = live_session_answers.session_id AND ls.teacher_id = auth.uid())
);

-- ===== RPCs =====

-- Teacher starts a session from one of their own published quizzes.
-- Code alphabet excludes ambiguous characters (0/O, 1/I/L); generated and
-- retried inside the transaction rather than client-side + browser retry.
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
GRANT EXECUTE ON FUNCTION public.start_live_session(uuid) TO authenticated;

-- Student joins by code. Real identity (students.id via auth.uid()) replaces
-- Smart Kids' localStorage device_id guest hack — ON CONFLICT DO NOTHING
-- makes rejoin-on-refresh idempotent without any client-side token.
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
GRANT EXECUTE ON FUNCTION public.join_live_session(text) TO authenticated;

-- The current question, answer-key fields stripped per type while the
-- question is still live; revealed once status moves to 'results'/'finished'.
-- This is the concrete fix for the "answer key visible in the payload"
-- gap the Smart Kids audit documented and never closed.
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
GRANT EXECUTE ON FUNCTION public.get_live_question_public(uuid) TO authenticated;

-- Teacher-only state transitions.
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
GRANT EXECUTE ON FUNCTION public.advance_live_session(uuid, int, public.live_session_status) TO authenticated;

CREATE OR REPLACE FUNCTION public.finish_live_session(p_session_id uuid)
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
    RAISE EXCEPTION 'Танҳо омӯзгори дарс метавонад хотима диҳад';
  END IF;

  UPDATE public.live_sessions
  SET status = 'finished', finished_at = now()
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;
GRANT EXECUTE ON FUNCTION public.finish_live_session(uuid) TO authenticated;

-- Atomic score bump — service-role only (called from grade-live-answer),
-- mirrors Smart Kids' increment_participant_score fix for the
-- read-modify-write race, but never exposed to authenticated at all.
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
REVOKE ALL ON FUNCTION public.increment_live_participant_score(uuid, int, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_live_participant_score(uuid, int, boolean) TO service_role;

-- ===== REALTIME =====
-- A prior migration (20260909080000) found that NO table in this project
-- was ever added to the supabase_realtime publication, so the app's one
-- existing postgres_changes subscription silently never received any
-- event at all (channel join succeeds, then the server immediately errors
-- "Unable to subscribe to changes... check Realtime is enabled"). Every
-- table this feature subscribes to from the client must be added here or
-- the whole live experience is silently dead on arrival the same way.
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_session_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_session_answers;
