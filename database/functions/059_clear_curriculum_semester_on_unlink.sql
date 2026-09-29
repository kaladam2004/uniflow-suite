-- Function/RPC 059: public.clear_curriculum_semester_on_unlink
-- Source: migration 102 (20260905160000_phase2_hardening_fixes.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.clear_curriculum_semester_on_unlink()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.curriculum_plan_id IS NULL THEN
    NEW.curriculum_semester_number := NULL;
  END IF;
  RETURN NEW;
END;
$$;
