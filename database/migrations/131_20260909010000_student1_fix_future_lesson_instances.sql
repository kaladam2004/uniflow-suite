-- The previous migration (20260909000000) used CURRENT_DATE to bound
-- lesson_instances at "today" — but CURRENT_DATE on the live Postgres
-- server is the REAL wall-clock date, unrelated to this app's simulated
-- "2026" timeline (the app's own "today" is 2026-09-09, confirmed by the
-- user). Since the real server date is later than the semester's own
-- end_date (2026-12-25), LEAST(end_date, CURRENT_DATE) just returned
-- end_date — so it wrongly created lesson_instances (and attendance) for
-- the ENTIRE semester through December, including months that haven't
-- happened yet in the app's own timeline.
--
-- Deletes every current-semester lesson_instance dated after 2026-09-09
-- (the app's real "today") for this group. attendance.lesson_instance_id
-- is ON DELETE CASCADE, so this also removes the attendance rows those
-- future instances wrongly got.

DELETE FROM public.lesson_instances li
USING public.schedule_lessons sl
WHERE li.schedule_lesson_id = sl.id
  AND sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
  AND li.lesson_date > '2026-09-09';
