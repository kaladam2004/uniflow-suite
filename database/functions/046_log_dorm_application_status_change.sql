-- Function/RPC 046: public.log_dorm_application_status_change
-- Source: migration 077 (20260715000008_dorm_application_history.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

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
