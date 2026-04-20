
-- ============================================================
-- ENUMS: extend submission_status & contract_status
-- ============================================================
ALTER TYPE public.submission_status ADD VALUE IF NOT EXISTS 'not_submitted';
ALTER TYPE public.contract_status ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE public.contract_status ADD VALUE IF NOT EXISTS 'paid';

-- ============================================================
-- HOMEWORK: add assignment_id alias OR fix homework_submissions
-- (we'll keep homework_id as canonical, no alias)
-- ============================================================

-- ============================================================
-- TEACHER_LOADS: add deleted_at for soft delete
-- ============================================================
ALTER TABLE public.teacher_loads ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- ============================================================
-- LIBRARY MODULE
-- ============================================================
DO $$ BEGIN
  CREATE TYPE public.book_submission_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.book_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_tg TEXT NOT NULL,
  name_ru TEXT,
  parent_id UUID REFERENCES public.book_categories(id) ON DELETE SET NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.book_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bc_select" ON public.book_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "bc_modify" ON public.book_categories FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE TRIGGER trg_bc_uat BEFORE UPDATE ON public.book_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  author TEXT,
  isbn TEXT,
  category_id UUID REFERENCES public.book_categories(id) ON DELETE SET NULL,
  description TEXT,
  publish_year INT,
  publisher TEXT,
  language TEXT NOT NULL DEFAULT 'tg',
  pages INT,
  cover_url TEXT,
  file_url TEXT,
  downloads_count INT NOT NULL DEFAULT 0,
  uploaded_by UUID,
  is_published BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bk_select" ON public.books FOR SELECT TO authenticated
  USING (deleted_at IS NULL OR current_user_is_super_admin());
CREATE POLICY "bk_modify" ON public.books FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE TRIGGER trg_bk_uat BEFORE UPDATE ON public.books
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.teacher_book_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL,
  title TEXT NOT NULL,
  author TEXT,
  description TEXT,
  category_id UUID REFERENCES public.book_categories(id),
  file_url TEXT,
  status public.book_submission_status NOT NULL DEFAULT 'pending',
  review_notes TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  book_id UUID REFERENCES public.books(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_book_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tbs_select" ON public.teacher_book_submissions FOR SELECT TO authenticated
  USING (teacher_id = auth.uid() OR has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE POLICY "tbs_insert" ON public.teacher_book_submissions FOR INSERT TO authenticated
  WITH CHECK (teacher_id = auth.uid());
CREATE POLICY "tbs_update" ON public.teacher_book_submissions FOR UPDATE TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE POLICY "tbs_delete" ON public.teacher_book_submissions FOR DELETE TO authenticated
  USING (teacher_id = auth.uid() OR has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE TRIGGER trg_tbs_uat BEFORE UPDATE ON public.teacher_book_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.book_download_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.book_download_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bdl_select" ON public.book_download_logs FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE POLICY "bdl_insert" ON public.book_download_logs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
