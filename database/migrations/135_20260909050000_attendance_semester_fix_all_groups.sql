-- SYSTEM-WIDE fix for the CURRENT_DATE/future-semester attendance bug
-- (previously fixed only for group FIT-101 in 20260908010000/20260909000000/
-- 20260909010000). The audit's data-quality sweep found the same bug at
-- full database scale: 93,152 of 93,901 attendance rows (99.2%) were
-- attached to lesson_instances of the "spring 2027" semester
-- (997fb8ee-8f2c-48ee-bff9-33f86d82746b, start_date 2027-02-01,
-- is_current=false — a semester that has not started in the app's own
-- 2026-09-09 "today"), while the actually-current semester
-- (87a5bbdc-b04a-498e-a879-d5ad85b306be, autumn 2026) had lesson_instances
-- spanning its ENTIRE date range through 2026-12-25 (also wrong — future
-- lessons that haven't happened can't have attendance) and only 32/998
-- past/today lesson_instances actually carrying a real attendance row.
-- Root cause confirmed live: lesson_instances for spring 2027 span exactly
-- 2027-02-01..2027-05-28 (that semester's own start/end), meaning whatever
-- generated them used LEAST(end_date, CURRENT_DATE) with the real Postgres
-- server's wall-clock CURRENT_DATE — which is after 2027-05-28 — instead of
-- the app's simulated "today". Same gotcha as 20260909010000, at scale.
--
-- This migration (already executed once via direct REST calls as
-- super_admin during the live audit on 2026-09-09, and re-expressed here in
-- SQL form for the migration history / reproducibility record — running it
-- again is a safe no-op thanks to the NOT EXISTS guards and the fact there
-- is nothing left to delete):
--   1. Deletes every lesson_instance under the not-yet-started spring-2027
--      semester (cascades to attendance via lesson_instances.schedule_lesson_id
--      -> attendance.lesson_instance_id ON DELETE CASCADE).
--   2. Deletes every lesson_instance under the CURRENT semester dated after
--      the app's literal simulated "today" (2026-09-09 — hardcoded per this
--      session's established rule: never use CURRENT_DATE/now() for this).
--   3. Backfills real attendance for every remaining current-semester
--      lesson_instance (i.e. every day 2026-09-01..2026-09-09 that actually
--      happened) x every actively-enrolled student in that lesson's group
--      (all 31 groups, not just FIT-101), using the same ~92/4/4
--      present/late/absent hash-based split established in 20260908010000.

DELETE FROM public.lesson_instances li
USING public.schedule_lessons sl
WHERE li.schedule_lesson_id = sl.id
  AND sl.semester_id = '997fb8ee-8f2c-48ee-bff9-33f86d82746b';

DELETE FROM public.lesson_instances li
USING public.schedule_lessons sl
WHERE li.schedule_lesson_id = sl.id
  AND sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
  AND li.lesson_date > '2026-09-09';

INSERT INTO public.attendance (student_id, lesson_instance_id, status)
SELECT s.id, li.id,
       CASE
         WHEN abs(hashtext(li.id::text || s.id::text)) % 100 < 3 THEN 'absent'
         WHEN abs(hashtext(li.id::text || s.id::text)) % 100 < 8 THEN 'late'
         ELSE 'present'
       END::attendance_status
FROM public.lesson_instances li
JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
JOIN public.students s ON s.group_id = sl.group_id AND s.status = 'active' AND s.deleted_at IS NULL
WHERE sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
  AND li.lesson_date <= '2026-09-09'
  AND NOT EXISTS (
    SELECT 1 FROM public.attendance a
    WHERE a.lesson_instance_id = li.id AND a.student_id = s.id
  );
