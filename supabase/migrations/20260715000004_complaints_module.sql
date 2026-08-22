-- ============================================================================
-- Маркази шикоятҳо ва муроҷиатҳо (complaints)
--
-- Дар тамоми система ягон ҷадвал/саҳифаи шикоят вуҷуд надошт (санҷида
-- шуд) — донишҷӯён танҳо ба таври шифоҳӣ ба деканат муроҷиат мекарданд.
-- Доираи ин версия: пешниҳод аз донишҷӯ + мушоҳидаи Ректор. Триаж-и
-- пурра барои dormitory_manager/librarian/dean/hod дар ин марҳала сохта
-- намешавад — вале дастрасии SELECT аллакай дода мешавад, то дар оянда
-- бе миграцияи иловагӣ саҳифаи триаж сохта шавад.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.complaints (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submitter_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category          TEXT NOT NULL CHECK (category IN ('academic', 'dormitory', 'library', 'discipline', 'other')),
  subject           TEXT NOT NULL,
  description       TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'in_review', 'resolved', 'rejected')),
  priority          TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  assigned_to       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_note   TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at       TIMESTAMPTZ
);

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

CREATE POLICY complaints_select ON public.complaints FOR SELECT TO authenticated
  USING (
    submitter_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR (category = 'dormitory' AND public.has_any_role(auth.uid(), ARRAY['dormitory_manager']::app_role[]))
    OR (category = 'library'   AND public.has_any_role(auth.uid(), ARRAY['librarian']::app_role[]))
    OR (category = 'academic'  AND public.has_any_role(auth.uid(), ARRAY['dean','vice_dean','head_of_department']::app_role[]))
  );

CREATE POLICY complaints_insert ON public.complaints FOR INSERT TO authenticated
  WITH CHECK (submitter_id = auth.uid());

CREATE POLICY complaints_update_admin ON public.complaints FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE TRIGGER trg_complaints_uat BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS ix_complaints_status ON public.complaints(status);
CREATE INDEX IF NOT EXISTS ix_complaints_submitter ON public.complaints(submitter_id);
CREATE INDEX IF NOT EXISTS ix_complaints_category ON public.complaints(category);
