-- Function/RPC 007: public.trg_exam_result_recompute
-- Source: migration 002 (20260419160653_2af00206-bda7-4484-af6f-576e99446d91.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.trg_exam_result_recompute()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_subject UUID; v_semester UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT subject_id, semester_id INTO v_subject, v_semester FROM public.exams WHERE id = OLD.exam_id;
    IF v_subject IS NOT NULL THEN
      PERFORM public.recompute_final_result(OLD.student_id, v_subject, v_semester);
    END IF;
    RETURN OLD;
  ELSE
    SELECT subject_id, semester_id INTO v_subject, v_semester FROM public.exams WHERE id = NEW.exam_id;
    PERFORM public.recompute_final_result(NEW.student_id, v_subject, v_semester);
    RETURN NEW;
  END IF;
END;$$;
