-- ============================================================================
-- Таърихи қарорҳои дархости хобгоҳ (dorm_application_history)
--
-- dorm_applications.status/reviewed_by/reviewed_at ҳар дафъа REWRITE
-- мешаванд (dorm_review_application RPC — як UPDATE оддӣ, бе сабти
-- таърих). Барои Ректор "таърихи қарорҳо" воқеан бинад, ҷадвали нав ва
-- триггери AFTER UPDATE месозем, ки ҳар тағйири status-ро сабт мекунад.
--
-- МУҲИМ: ин танҳо аз лаҳзаи насби ҳамин миграция сабт мешавад — таърихи
-- қаблӣ барқарор намешавад (дар UI бояд ошкоро гуфта шавад).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.dorm_application_history (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.dorm_applications(id) ON DELETE CASCADE,
  old_status     public.dorm_app_status,
  new_status     public.dorm_app_status NOT NULL,
  reviewed_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  review_notes   TEXT,
  changed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.dorm_application_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dah_select ON public.dorm_application_history;
CREATE POLICY dah_select ON public.dorm_application_history FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.dorm_applications a
      WHERE a.id = dorm_application_history.application_id
        AND public.user_can_view_student(a.student_id)
    )
  );

CREATE OR REPLACE FUNCTION public.log_dorm_application_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.dorm_application_history (application_id, old_status, new_status, reviewed_by, review_notes)
    VALUES (NEW.id, OLD.status, NEW.status, NEW.reviewed_by, NEW.review_notes);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dorm_app_history ON public.dorm_applications;
CREATE TRIGGER trg_dorm_app_history AFTER UPDATE ON public.dorm_applications
  FOR EACH ROW EXECUTE FUNCTION public.log_dorm_application_status_change();

CREATE INDEX IF NOT EXISTS ix_dah_application ON public.dorm_application_history(application_id);
