-- Function/RPC 022: public.sync_homework_submission_ids
-- Source: migration 014 (20260420123009_74216a08-7cd2-4d4a-94c3-90e0f2c5a063.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.sync_homework_submission_ids()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.assignment_id IS NOT NULL AND NEW.homework_id IS NULL THEN
    NEW.homework_id := NEW.assignment_id;
  ELSIF NEW.homework_id IS NOT NULL AND NEW.assignment_id IS NULL THEN
    NEW.assignment_id := NEW.homework_id;
  END IF;
  RETURN NEW;
END;
$$;
