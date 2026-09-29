-- Function/RPC 072: public.trg_dorm_application_history
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.trg_dorm_application_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.dorm_application_history(application_id, old_status, new_status, reviewed_by, review_notes)
    VALUES (NEW.id, NULL, NEW.status, auth.uid(), NEW.review_notes);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.dorm_application_history(application_id, old_status, new_status, reviewed_by, review_notes)
    VALUES (NEW.id, OLD.status, NEW.status, COALESCE(NEW.reviewed_by, auth.uid()),
            COALESCE(NEW.rejection_reason, NEW.review_notes));
  END IF;
  RETURN NEW;
END; $$;
