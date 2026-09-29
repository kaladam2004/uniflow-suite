-- Function/RPC 014: public.trg_notify_contract_change
-- Source: migration 006 (20260420000002_part2_library_dorm_tests_archive.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.trg_notify_contract_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user_id UUID;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT s.user_id INTO v_user_id FROM public.students s WHERE s.id = NEW.student_id;
    IF v_user_id IS NOT NULL THEN
      INSERT INTO public.notifications(user_id, title, body, type, entity_type, entity_id)
      VALUES (v_user_id,
        'Шартномаи шумо навсозӣ шуд',
        'Ҳолати нав: ' || NEW.status::text,
        CASE NEW.status WHEN 'verified' THEN 'success' WHEN 'rejected' THEN 'error' ELSE 'info' END,
        'student_contracts', NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;$$;
