-- ============================================================================
-- Пайгирии парвандаҳои интизомии пеш аз фармони расмӣ (discipline_cases)
--
-- student_orders (order_type = 'expel'/'expulsion') танҳо қадами
-- НИҲОИИ интизом аст, ки аллакай бо rector_approval_required enforced
-- аст — ин ҷо ба он ДАСТ НАМЕРАСОНЕМ. Он чи вуҷуд надошт: сабти
-- зинаҳои пеш аз он (огоҳӣ, испытательный срок, тафтишот). linked_order_id
-- дар версияи аввал NULL мемонад — ягон код қиммати order_type-ро
-- намехонад/наменависад, бинобар ин номуайянии enum байни ду миграцияи
-- қаблӣ (order_type) ба ин версия таъсир намерасонад.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.discipline_cases (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  category          TEXT NOT NULL,
  severity          TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('warning', 'probation', 'hearing', 'expulsion_recommended')),
  description       TEXT NOT NULL,
  reported_by       UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'escalated')),
  resolution_note   TEXT,
  linked_order_id   UUID REFERENCES public.student_orders(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at       TIMESTAMPTZ
);

ALTER TABLE public.discipline_cases ENABLE ROW LEVEL SECURITY;

CREATE POLICY dc_select ON public.discipline_cases FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR public.user_can_view_student(student_id)
  );

CREATE POLICY dc_insert ON public.discipline_cases FOR INSERT TO authenticated
  WITH CHECK (
    reported_by = auth.uid()
    AND public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator','registrar']::app_role[])
  );

CREATE POLICY dc_update ON public.discipline_cases FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department']::app_role[]));

CREATE TRIGGER trg_dc_uat BEFORE UPDATE ON public.discipline_cases
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS ix_dc_student ON public.discipline_cases(student_id);
CREATE INDEX IF NOT EXISTS ix_dc_status ON public.discipline_cases(status);
