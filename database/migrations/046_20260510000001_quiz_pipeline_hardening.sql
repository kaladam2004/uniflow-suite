-- Quiz pipeline hardening
-- Ensures true_false type exists, storage bucket is created, and service-role can update quiz status

-- 1. Add true_false to enum if missing
DO $$ BEGIN
  ALTER TYPE public.quiz_question_type ADD VALUE IF NOT EXISTS 'true_false';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Ensure quiz-pdfs bucket exists (idempotent)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'quiz-pdfs',
  'quiz-pdfs',
  false,
  31457280,  -- 30 MB
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Storage RLS policies (idempotent)
DROP POLICY IF EXISTS "quiz_pdfs_owner_read"   ON storage.objects;
DROP POLICY IF EXISTS "quiz_pdfs_owner_insert" ON storage.objects;
DROP POLICY IF EXISTS "quiz_pdfs_owner_delete" ON storage.objects;

CREATE POLICY "quiz_pdfs_owner_read" ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'quiz-pdfs'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[])
  )
);

CREATE POLICY "quiz_pdfs_owner_insert" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'quiz-pdfs'
  AND auth.uid()::text = (storage.foldername(name))[1]
  AND public.has_any_role(auth.uid(), ARRAY['teacher','test_center_admin','exam_manager','super_admin']::public.app_role[])
);

CREATE POLICY "quiz_pdfs_owner_delete" ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'quiz-pdfs'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::public.app_role[])
  )
);

-- 4. Ensure quiz_sets has all columns the edge function writes
ALTER TABLE public.quiz_sets
  ADD COLUMN IF NOT EXISTS ai_model              TEXT,
  ADD COLUMN IF NOT EXISTS source_text_excerpt   TEXT,
  ADD COLUMN IF NOT EXISTS ai_generation_meta    JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS shuffle_questions      BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS shuffle_options        BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_results_immediately BOOLEAN NOT NULL DEFAULT true;

-- 5. Ensure quiz_sets RLS allows the creator to do all needed ops
-- The service-role key used by the edge function bypasses RLS entirely,
-- so no extra policy is needed for the edge function itself.

-- 6. Grant service role explicit access (redundant but explicit)
GRANT ALL ON public.quiz_sets          TO service_role;
GRANT ALL ON public.quiz_set_questions TO service_role;
