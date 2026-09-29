-- Function/RPC 008: public.trg_rating_recompute
-- Source: migration 002 (20260419160653_2af00206-bda7-4484-af6f-576e99446d91.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.trg_rating_recompute()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recompute_final_result(OLD.student_id, OLD.subject_id, OLD.semester_id);
    RETURN OLD;
  ELSE
    PERFORM public.recompute_final_result(NEW.student_id, NEW.subject_id, NEW.semester_id);
    RETURN NEW;
  END IF;
END;$$;
