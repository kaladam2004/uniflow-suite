
-- 1. Add new enum values to existing enums (use DO block for safety)
DO $$ BEGIN
  ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'executed';
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE transcript_status ADD VALUE IF NOT EXISTS 'submitted';
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE transcript_status ADD VALUE IF NOT EXISTS 'approved';
EXCEPTION WHEN others THEN NULL; END $$;

-- 2. Create test_status enum + tests table for Test Center
DO $$ BEGIN
  CREATE TYPE test_status AS ENUM ('draft','scheduled','active','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  semester_id UUID REFERENCES public.semesters(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status test_status NOT NULL DEFAULT 'draft',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  time_limit_min INTEGER NOT NULL DEFAULT 60,
  total_questions INTEGER NOT NULL DEFAULT 0,
  passing_score NUMERIC(5,2) NOT NULL DEFAULT 50,
  notes TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tests_select ON public.tests;
CREATE POLICY tests_select ON public.tests FOR SELECT TO authenticated
USING (deleted_at IS NULL OR current_user_is_super_admin());

DROP POLICY IF EXISTS tests_modify ON public.tests;
CREATE POLICY tests_modify ON public.tests FOR ALL TO authenticated
USING (has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager']::app_role[]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','exam_manager']::app_role[]));

DROP TRIGGER IF EXISTS trg_tests_updated ON public.tests;
CREATE TRIGGER trg_tests_updated BEFORE UPDATE ON public.tests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Create system_settings table
CREATE TABLE IF NOT EXISTS public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ss_select ON public.system_settings;
CREATE POLICY ss_select ON public.system_settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS ss_modify ON public.system_settings;
CREATE POLICY ss_modify ON public.system_settings FOR ALL TO authenticated
USING (current_user_is_super_admin())
WITH CHECK (current_user_is_super_admin());

DROP TRIGGER IF EXISTS trg_ss_updated ON public.system_settings;
CREATE TRIGGER trg_ss_updated BEFORE UPDATE ON public.system_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Add RLS to ledger_entries (currently has none)
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS le_select ON public.ledger_entries;
CREATE POLICY le_select ON public.ledger_entries FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.student_contracts sc
    WHERE sc.id = ledger_entries.contract_id
    AND (
      user_can_view_student(sc.student_id)
      OR has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean','rector']::app_role[])
    )
  )
);

DROP POLICY IF EXISTS le_modify ON public.ledger_entries;
CREATE POLICY le_modify ON public.ledger_entries FOR ALL TO authenticated
USING (has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]));

-- 5. Add 'description' column to announcements isn't needed — title already exists, fix check by ensuring field
-- (verified via \d announcements: title TEXT NOT NULL exists)

-- 6. Add objectives, description, etc to syllabi if missing
ALTER TABLE public.syllabi ADD COLUMN IF NOT EXISTS objectives TEXT;
ALTER TABLE public.syllabi ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.syllabi ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL;
