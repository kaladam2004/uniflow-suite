-- MAJOR FIX: calculate_student_risk_ml() (20260907160000) was only ever
-- called once, from that migration's own bulk backfill DO block — there was
-- no cron/trigger to keep risk_scores/risk_alerts current as real
-- attendance/homework/grade data changes day to day. A "live ML" feature
-- that only ever ran once is misleading for a competition demo.
--
-- This schedules a real recompute (no HTTP hop needed — calculate_student_
-- risk_ml is a plain SQL-callable Postgres function, not an edge function,
-- so pg_cron can call it directly) once a day for every active student
-- against the current semester. Runs at 02:00 UTC — after the day's real
-- activity (attendance marks, homework submissions) has settled, before
-- staff dashboards are checked in the morning.

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ml-risk-daily-recompute') THEN
    PERFORM cron.unschedule('ml-risk-daily-recompute');
  END IF;
END $$;

SELECT cron.schedule(
  'ml-risk-daily-recompute',
  '0 2 * * *',
  $cron$
  DO $do$
  DECLARE
    v_current_semester UUID;
    v_student RECORD;
  BEGIN
    SELECT id INTO v_current_semester FROM public.semesters WHERE is_current = true LIMIT 1;
    IF v_current_semester IS NULL THEN
      RETURN;
    END IF;
    FOR v_student IN SELECT id FROM public.students WHERE status = 'active' AND deleted_at IS NULL LOOP
      PERFORM public.calculate_student_risk_ml(v_student.id, v_current_semester);
    END LOOP;
  END;
  $do$;
  $cron$
);
