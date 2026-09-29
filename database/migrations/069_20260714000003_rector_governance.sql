-- ============================================================================
-- UNIVERSITY GOVERNANCE & CONTROL CENTER — миқдори дақиқи ваколати Ректор,
-- бидуни вайрон кардани доираи техникии Супер Админ.
--
-- Тафтиш карда шуд (RLS-и зинда): system_settings.ss_modify танҳо барои
-- super_admin аст; rector ҳатто "rector_approval_required"-и ба номи худаш
-- буда наметавонад тағйир диҳад. Ин ҷо як policy-и ИЛОВАГӢ (на ивазкунанда)
-- илова мешавад, ки ба rector танҳо КАЛИДҲОИ СИЁСАТИ АКАДЕМӢ (на техникӣ/
-- амниятӣ) — рӯйхати сахти сафед — иҷозати UPDATE медиҳад. maintenance_mode,
-- two_factor_auth_required ва монанди онҳо то ҳол танҳо аз они Супер Админ
-- мемонанд.
--
-- Инчунин governance_requests — механизми воқеии delegation/emergency
-- request: Ректор дархост мекунад (масалан, додани нақши vice_dean), Супер
-- Админ (соҳиби воқеии платформа) тасдиқ/иҷро мекунад. Ректор ҳеҷ гоҳ
-- бевосита ба user_roles навишта наметавонад — RLS-и мавҷуда тағйир
-- намеёбад.
-- ============================================================================

-- ── 1. Сиёсати академии таҳти назорати Ректор (сахт маҳдуд) ──────────────
CREATE POLICY "ss_modify_rector_academic_policy" ON public.system_settings
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['rector']::app_role[])
    AND key IN ('registration_open', 'nb_threshold_pct', 'exam_block_unverified_contract', 'rector_approval_required')
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['rector']::app_role[])
    AND key IN ('registration_open', 'nb_threshold_pct', 'exam_block_unverified_contract', 'rector_approval_required')
  );

-- ── 2. Дархости идоракунӣ (delegation / policy escalation / emergency) ───
CREATE TABLE IF NOT EXISTS public.governance_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_type      TEXT NOT NULL CHECK (request_type IN ('role_grant', 'role_revoke', 'policy_escalation', 'emergency_action', 'other')),
  title             TEXT NOT NULL,
  description       TEXT,
  target_user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_role       app_role,
  target_faculty_id UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  target_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'executed')),
  requested_by      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewed_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at       TIMESTAMPTZ,
  review_note       TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.governance_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "gr_select" ON public.governance_requests FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE POLICY "gr_insert_rector" ON public.governance_requests FOR INSERT TO authenticated
  WITH CHECK (requested_by = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['rector']::app_role[]));

-- Ректор танҳо дархости ҳанӯз "pending"-и худашро бекор карда метавонад
-- (навсозии status ба 'rejected' аз тарафи худи ӯ = бекоркунӣ, на тасдиқ).
CREATE POLICY "gr_update_own_pending" ON public.governance_requests FOR UPDATE TO authenticated
  USING (requested_by = auth.uid() AND status = 'pending' AND public.has_any_role(auth.uid(), ARRAY['rector']::app_role[]))
  WITH CHECK (requested_by = auth.uid() AND status = 'rejected');

-- Танҳо Супер Админ метавонад тасдиқ/рад/иҷро кунад (яъне status-ро ба
-- approved/executed баргардонад, ё бо тавзеҳ рад кунад).
CREATE POLICY "gr_review_super_admin" ON public.governance_requests FOR UPDATE TO authenticated
  USING (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

CREATE TRIGGER trg_gr_updated BEFORE UPDATE ON public.governance_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS ix_gr_status ON public.governance_requests(status);
CREATE INDEX IF NOT EXISTS ix_gr_requested_by ON public.governance_requests(requested_by);
