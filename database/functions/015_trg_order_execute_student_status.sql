-- Function/RPC 015: public.trg_order_execute_student_status
-- Source: migration 006 (20260420000002_part2_library_dorm_tests_archive.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.trg_order_execute_student_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'executed' AND OLD.status <> 'executed' THEN
    CASE NEW.type
      WHEN 'expulsion'      THEN UPDATE public.students SET status = 'expelled'       WHERE id = NEW.student_id;
      WHEN 'graduation'     THEN UPDATE public.students SET status = 'graduated'      WHERE id = NEW.student_id;
      WHEN 'academic_leave' THEN UPDATE public.students SET status = 'academic_leave' WHERE id = NEW.student_id;
      WHEN 'transfer'       THEN UPDATE public.students SET status = 'transferred'    WHERE id = NEW.student_id;
      WHEN 'admission'      THEN UPDATE public.students SET status = 'active'         WHERE id = NEW.student_id;
      WHEN 'reinstatement'  THEN UPDATE public.students SET status = 'active'         WHERE id = NEW.student_id;
      ELSE NULL;
    END CASE;
  END IF;
  RETURN NEW;
END;$$;
