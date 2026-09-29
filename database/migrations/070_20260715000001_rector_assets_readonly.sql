-- ============================================================================
-- Дастрасии хониши Ректор ба реестри амвол (assets)
--
-- assets ҳозир танҳо як policy дорад: assets_admin (FOR ALL, танҳо
-- super_admin). Ректор ҳамчун роҳбари олии донишгоҳ бояд ба реестри
-- амволи умумидонишгоҳӣ дастрасии хониш дошта бошад (Financial/Operations
-- Governance) — вале ХАТТИ ИДОРАКУНӢ (илова/тағйир/ҳазф) танҳо дар ихтиёри
-- Супер Админ мемонад. Policy-и нав ИЛОВАГӢ аст, ба assets_admin даст
-- намерасонад.
-- ============================================================================

DROP POLICY IF EXISTS assets_rector_select ON public.assets;
CREATE POLICY assets_rector_select ON public.assets FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['rector']::app_role[]));
