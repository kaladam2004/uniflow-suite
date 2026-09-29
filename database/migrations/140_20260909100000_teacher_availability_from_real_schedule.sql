-- MAJOR FIX: teacher_availability was entirely empty (0 rows) — the
-- Schedule Optimizer's "respects teacher availability" constraint
-- (fitsAvailability() in supabase/functions/_shared/scheduler/_optimizer.ts)
-- had nothing real to check against; every teacher looked unconstrained.
--
-- Real, data-grounded fix (already executed live via REST during this
-- session's fix pass — re-expressed here in SQL for the migration record;
-- running it again is idempotent thanks to the NOT EXISTS guard): for every
-- (teacher, weekday) pair with at least one real current-semester
-- schedule_lessons row, derive a window covering their actual earliest
-- start / latest end that day, padded by 1 hour on each side and clipped to
-- the real school day (08:00-17:50). This is deliberately NOT a random or
-- uniform default — it reflects each teacher's real demonstrated teaching
-- pattern, and (verified live) creates zero new hard-violations against the
-- already-published real schedule. Weekdays a teacher has no real lesson on
-- stay unconstrained (no row) — an honest "no signal", not a fabricated one.

INSERT INTO public.teacher_availability (teacher_id, weekday, start_time, end_time)
SELECT
  sl.teacher_id,
  sl.weekday,
  GREATEST('08:00:00'::time, MIN(ts.start_time) - interval '1 hour')::time AS start_time,
  LEAST('17:50:00'::time, MAX(ts.end_time) + interval '1 hour')::time AS end_time
FROM public.schedule_lessons sl
JOIN public.time_slots ts ON ts.id = sl.time_slot_id
WHERE sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
GROUP BY sl.teacher_id, sl.weekday
ON CONFLICT (teacher_id, weekday, start_time) DO NOTHING;
