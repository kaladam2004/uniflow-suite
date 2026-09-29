
-- ===== ENUMS =====
DO $$ BEGIN
  CREATE TYPE public.quiz_question_type AS ENUM ('mcq', 'short_answer', 'drag_drop');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quiz_set_status AS ENUM ('draft', 'generating', 'ready', 'published', 'archived', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quiz_language AS ENUM ('tg', 'ru', 'en');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quiz_difficulty AS ENUM ('easy', 'medium', 'hard', 'mixed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quiz_attempt_status AS ENUM ('in_progress', 'submitted', 'graded', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ===== QUIZ_SETS =====
CREATE TABLE IF NOT EXISTS public.quiz_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  semester_id UUID REFERENCES public.semesters(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  language public.quiz_language NOT NULL DEFAULT 'tg',
  difficulty public.quiz_difficulty NOT NULL DEFAULT 'medium',
  status public.quiz_set_status NOT NULL DEFAULT 'draft',
  total_questions INTEGER NOT NULL DEFAULT 0,
  time_limit_min INTEGER NOT NULL DEFAULT 30,
  passing_score NUMERIC(5,2) NOT NULL DEFAULT 50.00,
  max_attempts INTEGER NOT NULL DEFAULT 1,
  pdf_path TEXT,
  pdf_filename TEXT,
  source_text_excerpt TEXT,
  ai_model TEXT,
  ai_generation_meta JSONB DEFAULT '{}'::jsonb,
  question_types public.quiz_question_type[] NOT NULL DEFAULT ARRAY['mcq']::public.quiz_question_type[],
  shuffle_questions BOOLEAN NOT NULL DEFAULT true,
  shuffle_options BOOLEAN NOT NULL DEFAULT true,
  show_results_immediately BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quiz_sets_created_by ON public.quiz_sets(created_by) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_quiz_sets_group ON public.quiz_sets(group_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_quiz_sets_subject ON public.quiz_sets(subject_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_quiz_sets_status ON public.quiz_sets(status) WHERE deleted_at IS NULL;

-- ===== QUIZ_SET_QUESTIONS =====
CREATE TABLE IF NOT EXISTS public.quiz_set_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_set_id UUID NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  question_type public.quiz_question_type NOT NULL,
  question_text TEXT NOT NULL,
  -- For MCQ: { "options": ["A","B","C","D"], "correct_index": 0 }
  -- For SHORT_ANSWER: { "expected_answers": ["..."], "case_sensitive": false }
  -- For DRAG_DROP: { "mode":"matching"|"ordering", "items":[...], "pairs":[{left,right}] | "correct_order":[...] }
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation TEXT,
  points NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  difficulty public.quiz_difficulty,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(quiz_set_id, position)
);

CREATE INDEX IF NOT EXISTS idx_quiz_set_questions_set ON public.quiz_set_questions(quiz_set_id);

-- ===== QUIZ_ATTEMPTS =====
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_set_id UUID NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status public.quiz_attempt_status NOT NULL DEFAULT 'in_progress',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  graded_at TIMESTAMPTZ,
  score NUMERIC(5,2),
  max_score NUMERIC(5,2),
  percent NUMERIC(5,2),
  is_passed BOOLEAN,
  ai_grading_meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(quiz_set_id, student_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_set ON public.quiz_attempts(quiz_set_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON public.quiz_attempts(student_id);

-- ===== QUIZ_ATTEMPT_ANSWERS =====
CREATE TABLE IF NOT EXISTS public.quiz_attempt_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.quiz_set_questions(id) ON DELETE CASCADE,
  -- MCQ: { "selected_index": 2 }
  -- SHORT: { "text": "..." }
  -- DRAG_DROP: { "mode":"matching", "pairs":[{left,right}] } or { "mode":"ordering", "order":[...] }
  answer_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_correct BOOLEAN,
  awarded_points NUMERIC(5,2),
  ai_feedback TEXT,
  graded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempt_answers_attempt ON public.quiz_attempt_answers(attempt_id);

-- ===== TRIGGERS for updated_at =====
DROP TRIGGER IF EXISTS trg_quiz_sets_updated ON public.quiz_sets;
CREATE TRIGGER trg_quiz_sets_updated BEFORE UPDATE ON public.quiz_sets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_quiz_set_questions_updated ON public.quiz_set_questions;
CREATE TRIGGER trg_quiz_set_questions_updated BEFORE UPDATE ON public.quiz_set_questions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_quiz_attempts_updated ON public.quiz_attempts;
CREATE TRIGGER trg_quiz_attempts_updated BEFORE UPDATE ON public.quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_quiz_attempt_answers_updated ON public.quiz_attempt_answers;
CREATE TRIGGER trg_quiz_attempt_answers_updated BEFORE UPDATE ON public.quiz_attempt_answers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== RLS =====
ALTER TABLE public.quiz_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_set_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempt_answers ENABLE ROW LEVEL SECURITY;

-- ----- quiz_sets policies -----
DROP POLICY IF EXISTS "quiz_sets_select" ON public.quiz_sets;
CREATE POLICY "quiz_sets_select" ON public.quiz_sets FOR SELECT
TO authenticated
USING (
  deleted_at IS NULL AND (
    created_by = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','test_center_admin','exam_manager']::public.app_role[])
    OR (
      status IN ('published','ready')
      AND group_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.user_id = auth.uid() AND s.group_id = quiz_sets.group_id AND s.deleted_at IS NULL
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.groups g ON g.id = quiz_sets.group_id
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean','head_of_department','curator')
        AND (ur.faculty_id = g.faculty_id OR ur.group_id = g.id)
    )
  )
);

DROP POLICY IF EXISTS "quiz_sets_insert" ON public.quiz_sets;
CREATE POLICY "quiz_sets_insert" ON public.quiz_sets FOR INSERT
TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.has_any_role(auth.uid(), ARRAY['teacher','test_center_admin','exam_manager','super_admin']::public.app_role[])
);

DROP POLICY IF EXISTS "quiz_sets_update" ON public.quiz_sets;
CREATE POLICY "quiz_sets_update" ON public.quiz_sets FOR UPDATE
TO authenticated
USING (created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
WITH CHECK (created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]));

DROP POLICY IF EXISTS "quiz_sets_delete" ON public.quiz_sets;
CREATE POLICY "quiz_sets_delete" ON public.quiz_sets FOR DELETE
TO authenticated
USING (created_by = auth.uid() OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

-- ----- quiz_set_questions policies -----
DROP POLICY IF EXISTS "qsq_select" ON public.quiz_set_questions;
CREATE POLICY "qsq_select" ON public.quiz_set_questions FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.quiz_sets qs
    WHERE qs.id = quiz_set_questions.quiz_set_id
      -- reuses quiz_sets RLS via implicit policy chaining
  )
);

DROP POLICY IF EXISTS "qsq_modify" ON public.quiz_set_questions;
CREATE POLICY "qsq_modify" ON public.quiz_set_questions FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.quiz_sets qs
    WHERE qs.id = quiz_set_questions.quiz_set_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.quiz_sets qs
    WHERE qs.id = quiz_set_questions.quiz_set_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
  )
);

-- ----- quiz_attempts policies -----
DROP POLICY IF EXISTS "qa_select" ON public.quiz_attempts;
CREATE POLICY "qa_select" ON public.quiz_attempts FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = quiz_attempts.student_id AND s.user_id = auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.quiz_sets qs
    WHERE qs.id = quiz_attempts.quiz_set_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager','rector','academic_council']::public.app_role[]))
  )
  OR public.user_can_view_student(quiz_attempts.student_id)
);

DROP POLICY IF EXISTS "qa_insert" ON public.quiz_attempts;
CREATE POLICY "qa_insert" ON public.quiz_attempts FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = quiz_attempts.student_id AND s.user_id = auth.uid())
);

DROP POLICY IF EXISTS "qa_update" ON public.quiz_attempts;
CREATE POLICY "qa_update" ON public.quiz_attempts FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = quiz_attempts.student_id AND s.user_id = auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.quiz_sets qs
    WHERE qs.id = quiz_attempts.quiz_set_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
  )
);

-- ----- quiz_attempt_answers policies -----
DROP POLICY IF EXISTS "qaa_select" ON public.quiz_attempt_answers;
CREATE POLICY "qaa_select" ON public.quiz_attempt_answers FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.students s ON s.id = att.student_id
    WHERE att.id = quiz_attempt_answers.attempt_id AND s.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.quiz_sets qs ON qs.id = att.quiz_set_id
    WHERE att.id = quiz_attempt_answers.attempt_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager']::public.app_role[]))
  )
);

DROP POLICY IF EXISTS "qaa_modify" ON public.quiz_attempt_answers;
CREATE POLICY "qaa_modify" ON public.quiz_attempt_answers FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.students s ON s.id = att.student_id
    WHERE att.id = quiz_attempt_answers.attempt_id AND s.user_id = auth.uid() AND att.status = 'in_progress'
  )
  OR EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.quiz_sets qs ON qs.id = att.quiz_set_id
    WHERE att.id = quiz_attempt_answers.attempt_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.students s ON s.id = att.student_id
    WHERE att.id = quiz_attempt_answers.attempt_id AND s.user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.quiz_attempts att
    JOIN public.quiz_sets qs ON qs.id = att.quiz_set_id
    WHERE att.id = quiz_attempt_answers.attempt_id
      AND (qs.created_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[]))
  )
);

-- ===== STORAGE BUCKET =====
INSERT INTO storage.buckets (id, name, public)
VALUES ('quiz-pdfs', 'quiz-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "quiz_pdfs_owner_read" ON storage.objects;
CREATE POLICY "quiz_pdfs_owner_read" ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'quiz-pdfs'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[])
  )
);

DROP POLICY IF EXISTS "quiz_pdfs_owner_insert" ON storage.objects;
CREATE POLICY "quiz_pdfs_owner_insert" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'quiz-pdfs'
  AND auth.uid()::text = (storage.foldername(name))[1]
  AND public.has_any_role(auth.uid(), ARRAY['teacher','test_center_admin','exam_manager','super_admin']::public.app_role[])
);

DROP POLICY IF EXISTS "quiz_pdfs_owner_delete" ON storage.objects;
CREATE POLICY "quiz_pdfs_owner_delete" ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'quiz-pdfs'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[])
  )
);
