-- Function/RPC 016: public.handle_student_order_execution
-- Source: migration 008 (20260420000004_completion_logic.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.handle_student_order_execution()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'executed' AND (OLD.status IS NULL OR OLD.status <> 'executed') THEN
    IF NEW.type = 'admission' THEN
      UPDATE public.students SET status = 'active' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'expulsion' THEN
      UPDATE public.students SET status = 'expelled' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'graduation' THEN
      UPDATE public.students SET status = 'graduated' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'academic_leave' THEN
      UPDATE public.students SET status = 'on_leave' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'transfer' THEN
      -- Transfer logic might involve group changes if specified in notes or JSON
      NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
