-- ============================================================================
-- SLA (due_date) ва замимаи шикоят
--
-- due_date як бор, вақти сохтани сабт, аз рӯи priority ҳисоб карда
-- мешавад (2/5/10 рӯз). МАҲДУДИЯТ (ошкоро): тағйири priority баъд аз
-- сохтан due_date-ро аз нав ҳисоб намекунад.
-- ============================================================================

ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS attachment_url  TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS attachment_name TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS due_date DATE;

CREATE OR REPLACE FUNCTION public.set_complaint_due_date()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.due_date IS NULL THEN
    NEW.due_date := (NEW.created_at::date) + CASE NEW.priority
      WHEN 'high' THEN 2 WHEN 'low' THEN 10 ELSE 5 END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_complaints_due_date ON public.complaints;
CREATE TRIGGER trg_complaints_due_date BEFORE INSERT ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.set_complaint_due_date();
