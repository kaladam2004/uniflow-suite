-- teacher_loads is still completely empty for FIT-101 across all 3
-- semesters (current + both halves of the completed year), even though the
-- two earlier migrations that were supposed to backfill it (20260908000000
-- and 20260908010000) both ran without error and clearly did their OTHER
-- inserts (schedule_lessons, lesson_instances, attendance, final_results
-- all confirmed present via live query). This file re-does ONLY the
-- teacher_loads inserts, isolated, so it's easy to tell if this specific
-- statement is the one silently failing.
--
-- After running this, please run:
--   SELECT semester_id, count(*) FROM public.teacher_loads
--   WHERE group_id = '99999999-9999-9999-9999-999999999901' GROUP BY semester_id;
-- and tell me what it returns — it should show 3 rows: one per semester,
-- with 6 (current) / 10 (autumn) / 10 (spring) each.

INSERT INTO public.teacher_loads (group_id, semester_id, subject_id, teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status)
SELECT sl.group_id, sl.semester_id, sl.subject_id, sl.teacher_id,
       COUNT(*)::int, COUNT(*)::int, 0, 0, 'confirmed'::assignment_status
FROM public.schedule_lessons sl
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id IN (
    '87a5bbdc-b04a-498e-a879-d5ad85b306be',
    '66666666-6666-6666-6666-666666666603',
    '66666666-6666-6666-6666-666666666604'
  )
GROUP BY sl.group_id, sl.semester_id, sl.subject_id, sl.teacher_id
ON CONFLICT DO NOTHING;
