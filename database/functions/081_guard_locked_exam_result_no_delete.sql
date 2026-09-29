-- Function/RPC 081: public.guard_locked_exam_result_no_delete
-- Source: migration 134 (20260909040000_grade_lock_immutability.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.guard_locked_exam_result_no_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true THEN
    RAISE EXCEPTION 'FORBIDDEN: натиҷаи қулфшударо нест кардан мумкин нест — аввал кушоед';
  END IF;
  RETURN OLD;
END;
$$;
