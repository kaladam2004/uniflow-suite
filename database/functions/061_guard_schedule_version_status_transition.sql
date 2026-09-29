-- Function/RPC 061: public.guard_schedule_version_status_transition
-- Source: migration 102 (20260905160000_phase2_hardening_fixes.sql) — last of 3 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.guard_schedule_version_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('app.schedule_version_transition', true) = 'true' THEN
    RETURN NEW;
  END IF;
  IF OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'FORBIDDEN: пас аз пешниҳод, версия дигар бо UPDATE-и мустақим тағйирнопазир аст';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'FORBIDDEN: status танҳо тавассути submit/approve/reject/publish тағйир меёбад, на мустақим';
  END IF;
  RETURN NEW;
END;
$$;
