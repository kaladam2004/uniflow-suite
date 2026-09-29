-- Function/RPC 080: public.guard_locked_exam_result_immutable
-- Source: migration 134 (20260909040000_grade_lock_immutability.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.guard_locked_exam_result_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true AND NEW.is_locked = true
     AND (NEW.score IS DISTINCT FROM OLD.score
          OR NEW.is_absent IS DISTINCT FROM OLD.is_absent
          OR NEW.absent_reason IS DISTINCT FROM OLD.absent_reason
          OR NEW.notes IS DISTINCT FROM OLD.notes) THEN
    RAISE EXCEPTION 'FORBIDDEN: натиҷаи қулфшудаи имтиҳон тағйирнопазир аст — аввал кушоед (is_locked=false), баъд тағйир диҳед';
  END IF;
  RETURN NEW;
END;
$$;
