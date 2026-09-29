-- Add AI/section columns to syllabi
ALTER TABLE public.syllabi
  ADD COLUMN IF NOT EXISTS section_general jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_contacts jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_iii_description jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_v_content jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_vi_practice jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_vii_coursework jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_viii_lab jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_ix_literature jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_x_technical jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_xi_methodology jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_xii_independent jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_xiii_policy jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS section_xiv_grading jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS calendar_plan jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_book_ids uuid[] DEFAULT '{}'::uuid[],
  ADD COLUMN IF NOT EXISTS detected_language text,
  ADD COLUMN IF NOT EXISTS ai_generation_log jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

-- Track ingredient prompts/outputs separately for auditing (optional but useful)
CREATE TABLE IF NOT EXISTS public.syllabus_ai_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  syllabus_id uuid NOT NULL REFERENCES public.syllabi(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  language text,
  source_book_ids uuid[] DEFAULT '{}'::uuid[],
  prompt_input jsonb NOT NULL,
  ai_output jsonb,
  model text,
  status text NOT NULL DEFAULT 'pending',
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS ix_syllabus_ai_runs_syllabus ON public.syllabus_ai_runs(syllabus_id);

ALTER TABLE public.syllabus_ai_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "syl_ai_select" ON public.syllabus_ai_runs;
CREATE POLICY "syl_ai_select" ON public.syllabus_ai_runs FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR has_any_role(auth.uid(), ARRAY['super_admin'::app_role, 'head_of_department'::app_role, 'dean'::app_role])
);

DROP POLICY IF EXISTS "syl_ai_insert" ON public.syllabus_ai_runs;
CREATE POLICY "syl_ai_insert" ON public.syllabus_ai_runs FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "syl_ai_update" ON public.syllabus_ai_runs;
CREATE POLICY "syl_ai_update" ON public.syllabus_ai_runs FOR UPDATE TO authenticated
USING (user_id = auth.uid());