-- The current semester (autumn 2026, started 2026-09-01) had real
-- schedule_lessons (24 rows) and real teacher_loads (fixed in
-- 20260908030000/20260908040000), but zero lesson_instances — so Журнал
-- showed "—" in every single day cell, even for days that have already
-- happened, because there was no dated lesson occurrence to attach an
-- attendance status to. This backfills real lesson_instances + attendance
-- from the semester's actual start_date through today only (CURRENT_DATE,
-- not a hardcoded date, so this stays correct as real time passes) — never
-- for future dates, since a lesson that hasn't happened yet can't have a
-- real attendance mark. Same idempotent pattern and ~92/5/3
-- present/late/absent hash-based split as the completed-year backfill in
-- 20260908010000.

INSERT INTO public.lesson_instances (schedule_lesson_id, lesson_date, is_held)
SELECT sl.id, d::date, true
FROM public.schedule_lessons sl
JOIN public.semesters sem ON sem.id = sl.semester_id
CROSS JOIN LATERAL generate_series(sem.start_date::date, LEAST(sem.end_date::date, CURRENT_DATE), interval '1 day') AS d
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
  AND extract(dow FROM d) = CASE sl.weekday
        WHEN 'mon' THEN 1 WHEN 'tue' THEN 2 WHEN 'wed' THEN 3
        WHEN 'thu' THEN 4 WHEN 'fri' THEN 5 WHEN 'sat' THEN 6 END
  AND NOT EXISTS (
    SELECT 1 FROM public.lesson_instances li
    WHERE li.schedule_lesson_id = sl.id AND li.lesson_date = d::date
  );

INSERT INTO public.attendance (student_id, lesson_instance_id, status)
SELECT 'f1973751-11a5-46df-8366-f23f3f6c1c33', li.id,
       CASE
         WHEN abs(hashtext(li.id::text)) % 100 < 3 THEN 'absent'
         WHEN abs(hashtext(li.id::text)) % 100 < 8 THEN 'late'
         ELSE 'present'
       END::attendance_status
FROM public.lesson_instances li
JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
  AND NOT EXISTS (
    SELECT 1 FROM public.attendance a
    WHERE a.lesson_instance_id = li.id AND a.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
  );
