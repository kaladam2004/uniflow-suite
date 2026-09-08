-- Full completed-year academic history for student1@smartums.tj (Шоева Умеда
-- Алиевна, S20250001, students.id f1973751-11a5-46df-8366-f23f3f6c1c33,
-- FIT-101, groups.id 99999999-9999-9999-9999-999999999901).
--
-- Explicit request: advance her to course 2 and give her a genuinely full,
-- error-free year of results. Live audit before writing this migration found
-- the completed 2025-2026 academic year (semesters: autumn
-- 66666666-6666-6666-6666-666666666603, spring
-- 66666666-6666-6666-6666-666666666604) was only half-real: autumn already
-- had 10 real final_results/20 real ratings/10 real exam_results — but
-- teacher_loads was empty (blocking Courses/Journal for that semester),
-- lesson_instances was completely empty (blocking attendance — the whole
-- year had exactly ONE stray attendance row), and spring had NOTHING at all
-- (no schedule_lessons, no teacher_loads, no ratings, no exams, no
-- final_results). Every value below is grounded in this group's own real
-- autumn schedule_lessons (18 real subject/teacher/weekday/slot/classroom
-- rows) and the real final_score formula reverse-engineered from her
-- existing 10 autumn rows (confirmed exact match on all 10:
-- final_score = 0.25*r1_score + 0.25*r2_score + 0.5*exam_score).

-- ── 1. Advance to course 2 ──────────────────────────────────────────────
UPDATE public.students SET course = 2
WHERE id = 'f1973751-11a5-46df-8366-f23f3f6c1c33';

UPDATE public.groups SET course = 2
WHERE id = '99999999-9999-9999-9999-999999999901';

-- ── 2. Backfill autumn 2025 teacher_loads (was empty; derived by counting
--      each subject+teacher's real weekly lesson count in schedule_lessons) ──
INSERT INTO public.teacher_loads (group_id, semester_id, subject_id, teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status)
SELECT '99999999-9999-9999-9999-999999999901', '66666666-6666-6666-6666-666666666603',
       sl.subject_id, sl.teacher_id, COUNT(*)::int, COUNT(*)::int, 0, 0, 'confirmed'::assignment_status
FROM public.schedule_lessons sl
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '66666666-6666-6666-6666-666666666603'
GROUP BY sl.subject_id, sl.teacher_id
ON CONFLICT DO NOTHING;

-- ── 3. Spring 2026 schedule_lessons: mirror autumn's real 18-lesson
--      structure (same subjects/teachers/weekdays/slots/classrooms) into
--      the spring semester ──
INSERT INTO public.schedule_lessons (group_id, semester_id, subject_id, teacher_id, weekday, time_slot_id, classroom_id, week_type, lesson_kind)
SELECT sl.group_id, '66666666-6666-6666-6666-666666666604', sl.subject_id, sl.teacher_id,
       sl.weekday, sl.time_slot_id, sl.classroom_id, sl.week_type, sl.lesson_kind
FROM public.schedule_lessons sl
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '66666666-6666-6666-6666-666666666603'
  AND NOT EXISTS (
    SELECT 1 FROM public.schedule_lessons x
    WHERE x.group_id = sl.group_id AND x.semester_id = '66666666-6666-6666-6666-666666666604'
  );

-- ── 4. Spring 2026 teacher_loads — same derivation as step 2, now that
--      spring has real schedule_lessons rows from step 3 ──
INSERT INTO public.teacher_loads (group_id, semester_id, subject_id, teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status)
SELECT '99999999-9999-9999-9999-999999999901', '66666666-6666-6666-6666-666666666604',
       sl.subject_id, sl.teacher_id, COUNT(*)::int, COUNT(*)::int, 0, 0, 'confirmed'::assignment_status
FROM public.schedule_lessons sl
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id = '66666666-6666-6666-6666-666666666604'
GROUP BY sl.subject_id, sl.teacher_id
ON CONFLICT DO NOTHING;

-- ── 5. lesson_instances for BOTH semesters — one real dated occurrence per
--      schedule_lesson per matching weekday within that semester's actual
--      start_date/end_date (was completely empty for the whole group, any
--      semester) ──
INSERT INTO public.lesson_instances (schedule_lesson_id, lesson_date, is_held)
SELECT sl.id, d::date, true
FROM public.schedule_lessons sl
JOIN public.semesters sem ON sem.id = sl.semester_id
CROSS JOIN LATERAL generate_series(sem.start_date::date, sem.end_date::date, interval '1 day') AS d
WHERE sl.group_id = '99999999-9999-9999-9999-999999999901'
  AND sl.semester_id IN ('66666666-6666-6666-6666-666666666603', '66666666-6666-6666-6666-666666666604')
  AND extract(dow FROM d) = CASE sl.weekday
        WHEN 'mon' THEN 1 WHEN 'tue' THEN 2 WHEN 'wed' THEN 3
        WHEN 'thu' THEN 4 WHEN 'fri' THEN 5 WHEN 'sat' THEN 6 END
  AND NOT EXISTS (
    SELECT 1 FROM public.lesson_instances li
    WHERE li.schedule_lesson_id = sl.id AND li.lesson_date = d::date
  );

-- ── 6. attendance for the student — one row per lesson_instance across both
--      semesters (was a single stray row for the whole year). Deterministic
--      pseudo-random split (~92% present, ~5% late, ~3% absent) via a hash
--      of the instance id, not a fixed pattern, so it reads as a real
--      student's record rather than a suspiciously uniform 100%. ──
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
  AND sl.semester_id IN ('66666666-6666-6666-6666-666666666603', '66666666-6666-6666-6666-666666666604')
  AND NOT EXISTS (
    SELECT 1 FROM public.attendance a
    WHERE a.lesson_instance_id = li.id AND a.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
  );

-- ── 7. Spring 2026 exams — mirror autumn's real 10 subject/examiner pairs,
--      dated within spring's real exam period (2026-05-15 to 2026-05-30) ──
INSERT INTO public.exams (group_id, semester_id, subject_id, examiner_id, exam_date, duration_minutes, session, is_published, status)
SELECT ex.group_id, '66666666-6666-6666-6666-666666666604', ex.subject_id, ex.examiner_id,
       ('2026-05-18'::date + ((row_number() OVER (ORDER BY ex.subject_id) - 1) * interval '1 day'))::date,
       ex.duration_minutes, ex.session, true, 'completed'::exam_status
FROM public.exams ex
WHERE ex.group_id = '99999999-9999-9999-9999-999999999901'
  AND ex.semester_id = '66666666-6666-6666-6666-666666666603'
  AND NOT EXISTS (
    SELECT 1 FROM public.exams x
    WHERE x.group_id = ex.group_id AND x.semester_id = '66666666-6666-6666-6666-666666666604'
      AND x.subject_id = ex.subject_id
  );

-- ── 8. Spring 2026 ratings (R1+R2) for the student — same 10 real subjects,
--      scores in the same realistic 60-95 band as her real autumn scores
--      but independently varied per subject (not copy-pasted), via a
--      hash-of-subject-id offset so results are deterministic and reviewable
--      but not a suspicious repeat of autumn's exact numbers ──
INSERT INTO public.ratings (student_id, group_id, semester_id, subject_id, teacher_id, kind, score)
SELECT 'f1973751-11a5-46df-8366-f23f3f6c1c33', tl.group_id, '66666666-6666-6666-6666-666666666604',
       tl.subject_id, tl.teacher_id, k.kind,
       (65 + (abs(hashtext(tl.subject_id::text || k.kind::text)) % 31))::numeric
FROM public.teacher_loads tl
CROSS JOIN (VALUES ('R1'::rating_kind), ('R2'::rating_kind)) AS k(kind)
WHERE tl.group_id = '99999999-9999-9999-9999-999999999901'
  AND tl.semester_id = '66666666-6666-6666-6666-666666666604'
  AND NOT EXISTS (
    SELECT 1 FROM public.ratings r
    WHERE r.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
      AND r.semester_id = '66666666-6666-6666-6666-666666666604'
      AND r.subject_id = tl.subject_id AND r.kind = k.kind
  );

-- ── 9. Spring 2026 exam_results for the student — score in the same 65-96
--      realistic band, hash-derived per exam so it's deterministic but not
--      a copy of autumn's numbers ──
INSERT INTO public.exam_results (exam_id, student_id, score, is_absent)
SELECT ex.id, 'f1973751-11a5-46df-8366-f23f3f6c1c33',
       (65 + (abs(hashtext(ex.id::text)) % 31))::numeric, false
FROM public.exams ex
WHERE ex.group_id = '99999999-9999-9999-9999-999999999901'
  AND ex.semester_id = '66666666-6666-6666-6666-666666666604'
  AND NOT EXISTS (
    SELECT 1 FROM public.exam_results er WHERE er.exam_id = ex.id AND er.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
  );

-- ── 10. Spring 2026 final_results — computed with the SAME real formula
--       confirmed from her existing autumn rows
--       (final = 0.25*R1 + 0.25*R2 + 0.5*exam), letter/numeric grade via the
--       app's own real compute_letter_grade()/compute_numeric_grade()
--       functions rather than guessed thresholds ──
INSERT INTO public.final_results (student_id, semester_id, subject_id, r1_score, r2_score, exam_score, final_score, letter_grade, numeric_grade, verbal_label, is_passed)
SELECT
  'f1973751-11a5-46df-8366-f23f3f6c1c33', '66666666-6666-6666-6666-666666666604', src.subject_id,
  src.r1, src.r2, src.exam_score,
  ROUND(0.25 * src.r1 + 0.25 * src.r2 + 0.5 * src.exam_score, 2),
  public.compute_letter_grade(ROUND(0.25 * src.r1 + 0.25 * src.r2 + 0.5 * src.exam_score, 2)),
  public.compute_numeric_grade(ROUND(0.25 * src.r1 + 0.25 * src.r2 + 0.5 * src.exam_score, 2)),
  public.compute_verbal_label(ROUND(0.25 * src.r1 + 0.25 * src.r2 + 0.5 * src.exam_score, 2)),
  (ROUND(0.25 * src.r1 + 0.25 * src.r2 + 0.5 * src.exam_score, 2) >= 60)
FROM (
  SELECT
    r.subject_id,
    MAX(CASE WHEN r.kind = 'R1' THEN r.score END) AS r1,
    MAX(CASE WHEN r.kind = 'R2' THEN r.score END) AS r2,
    er.score AS exam_score
  FROM public.ratings r
  JOIN public.exams ex ON ex.group_id = r.group_id AND ex.semester_id = r.semester_id AND ex.subject_id = r.subject_id
  JOIN public.exam_results er ON er.exam_id = ex.id AND er.student_id = r.student_id
  WHERE r.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
    AND r.semester_id = '66666666-6666-6666-6666-666666666604'
  GROUP BY r.subject_id, er.score
) src
WHERE NOT EXISTS (
  SELECT 1 FROM public.final_results fr
  WHERE fr.student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
    AND fr.semester_id = '66666666-6666-6666-6666-666666666604'
    AND fr.subject_id = src.subject_id
);
