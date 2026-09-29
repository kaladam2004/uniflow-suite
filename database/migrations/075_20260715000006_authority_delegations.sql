-- ============================================================================
-- Ваколатгузории поёнии Ректор → Декан/Мудир (authority_delegations)
--
-- governance_requests (20260714000003) танҳо самти БОЛОӢ (Ректор →
-- Супер Админ) дорад. Ин ҷадвал самти ПОЁНИИ ваколатро сабт мекунад —
-- Ректор метавонад ба декан/мудир доираи муайяни ваколат диҳад
-- (масалан, ҳудуди тасдиқи шартнома). ҚАРОРИ ОГОҲ: ин версия ТАНҲО
-- сабти расмист — ба ягон нуқтаи тасдиқи воқеӣ (масалан ба
-- /dean/approvals) пайваст НАШУДААСТ. Татбиқи воқеӣ дар оянда, баъд аз
-- тасдиқи мушаххаси корбар, метавонад илова шавад.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.authority_delegations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  granted_by        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delegate_user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delegate_role     app_role NOT NULL,
  faculty_id        UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  department_id     UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  scope_type        TEXT NOT NULL CHECK (scope_type IN ('contract_approval_limit', 'discipline_case_authority', 'dormitory_exception')),
  scope_value       JSONB NOT NULL DEFAULT '{}'::jsonb,
  valid_from        TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until       TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at        TIMESTAMPTZ
);

ALTER TABLE public.authority_delegations ENABLE ROW LEVEL SECURITY;

CREATE POLICY ad_select_own ON public.authority_delegations FOR SELECT TO authenticated
  USING (
    granted_by = auth.uid()
    OR delegate_user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[])
  );

CREATE POLICY ad_manage_rector ON public.authority_delegations FOR ALL TO authenticated
  USING (granted_by = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['rector']::app_role[]))
  WITH CHECK (granted_by = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['rector']::app_role[]));

CREATE INDEX IF NOT EXISTS ix_ad_delegate ON public.authority_delegations(delegate_user_id);
CREATE INDEX IF NOT EXISTS ix_ad_granted_by ON public.authority_delegations(granted_by);
