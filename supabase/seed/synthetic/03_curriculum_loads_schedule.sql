-- ============================================================
-- SMART UMS — Synthetic Seed, Step 3/6: Curriculum, teacher_loads,
-- weekly schedule, minimal syllabi.
-- Note: schedule_lessons has no DB-level conflict constraint in this
-- schema (conflict checking lives in the ai-schedule-validate edge
-- function, app-layer only) — a little overlap in the synthetic
-- timetable is harmless here and does not block this script.
-- ============================================================

-- ── Curriculum plan (one per faculty) ──────────────────────
INSERT INTO public.curriculum_plans (id, faculty_id, name, course, admission_year, study_form, total_credits, status)
SELECT ('77770000-0000-0000-0000-00000000000' || row_number() OVER ())::uuid,
       f.id, 'Нақшаи таълимии ' || f.code || ' 2026-2027', 1, 2026, 'full_time', 240, 'approved'
FROM public.faculties f WHERE f.code IN ('FIT','FIQ','FFL','FTX')
  AND NOT EXISTS (SELECT 1 FROM public.curriculum_plans cp WHERE cp.faculty_id = f.id AND cp.name LIKE 'Нақшаи таълимии%2026-2027');

-- ── curriculum_subjects: real per-subject credits/semester/exam_type ──
-- Same (code_num, semester, credits, exam_type) data as in 01_structure.sql's
-- subjects VALUES lists — keep both in sync if you edit either.
-- Hours are derived from credits using the standard ~30h/credit convention
-- (40% lecture / 25% seminar / 35% independent study — srs_hours); lab_hours
-- is left 0 here (lab sessions are handled separately via schedule_lessons).
INSERT INTO public.curriculum_subjects (curriculum_plan_id, subject_id, semester_number, credits, exam_type, lecture_hours, seminar_hours, lab_hours, srs_hours, weeks, is_elective)
SELECT cp.id, s.id, v.sem, v.credits, v.kind::public.exam_type,
       round(v.credits * 30 * 0.40), round(v.credits * 30 * 0.25), 0, round(v.credits * 30 * 0.35), 15, false
FROM (VALUES
  (1,1,3,'exam'),(2,1,2,'exam'),(3,1,2,'exam'),(4,1,3,'exam'),(5,1,2,'exam'),(6,1,2,'exam'),(7,1,4,'exam'),(8,1,2,'exam'),(9,1,2,'credit'),
  (10,2,2,'exam'),(11,2,4,'exam'),(12,2,4,'exam'),(13,2,2,'exam'),(14,2,2,'exam'),(15,2,2,'exam'),(16,2,2,'exam'),(17,2,2,'exam'),(18,2,2,'credit'),
  (19,3,2,'exam'),(20,3,2,'exam'),(21,3,4,'exam'),(22,3,2,'exam'),(23,3,3,'exam'),(24,3,2,'exam'),(25,3,3,'exam'),(26,3,2,'exam'),
  (27,4,2,'exam'),(28,4,2,'exam'),(29,4,2,'coursework'),(30,4,2,'exam'),(31,4,2,'exam'),(32,4,2,'exam'),(33,4,3,'exam'),(34,4,2,'exam'),(35,4,2,'differentiated_credit'),(36,4,3,'exam'),
  (37,5,3,'exam'),(38,5,6,'exam'),(39,5,3,'exam'),(40,5,3,'exam'),(41,5,3,'exam'),(42,5,3,'exam'),(43,5,6,'exam'),(44,5,3,'exam'),
  (45,6,6,'exam'),(46,6,3,'exam'),(47,6,4,'exam'),(48,6,5,'exam'),(49,6,1,'coursework'),(50,6,3,'exam'),(51,6,6,'exam'),(52,6,3,'differentiated_credit')
) AS v(code_num, sem, credits, kind)
JOIN public.subjects s ON s.code = 'SUBJ-' || lpad(v.code_num::text, 3, '0')
JOIN public.faculties f ON f.code = 'FIT'
JOIN public.curriculum_plans cp ON cp.faculty_id = f.id AND cp.name LIKE 'Нақшаи таълимии%2026-2027'
WHERE NOT EXISTS (SELECT 1 FROM public.curriculum_subjects cs WHERE cs.curriculum_plan_id = cp.id AND cs.subject_id = s.id);

INSERT INTO public.curriculum_subjects (curriculum_plan_id, subject_id, semester_number, credits, exam_type, lecture_hours, seminar_hours, lab_hours, srs_hours, weeks, is_elective)
SELECT cp.id, s.id, v.sem, v.credits, v.kind::public.exam_type,
       round(v.credits * 30 * 0.40), round(v.credits * 30 * 0.25), 0, round(v.credits * 30 * 0.35), 15, false
FROM (VALUES
  (1,1,2,'exam'),(2,1,4,'exam'),(3,1,2,'exam'),(4,1,2,'exam'),(5,1,2,'exam'),(6,1,3,'exam'),(7,1,3,'exam'),
  (8,2,4,'exam'),(9,2,2,'exam'),(10,2,2,'exam'),(11,2,2,'credit'),(12,2,3,'exam'),(13,2,3,'exam'),(14,2,2,'exam'),
  (15,3,2,'exam'),(16,3,2,'exam'),(17,3,2,'exam'),(18,3,3,'exam'),(19,3,3,'exam'),(20,3,2,'exam'),(21,3,3,'exam'),
  (22,4,2,'exam'),(23,4,2,'exam'),(24,4,3,'exam'),(25,4,3,'exam'),(26,4,2,'exam'),(27,4,2,'exam'),(28,4,2,'coursework'),
  (29,5,3,'exam'),(30,5,3,'exam'),(31,5,2,'exam'),(32,5,3,'exam'),(33,5,2,'exam'),(34,5,3,'exam'),(35,5,3,'exam'),
  (36,6,3,'exam'),(37,6,3,'exam'),(38,6,2,'exam'),(39,6,1,'coursework'),(40,6,3,'differentiated_credit')
) AS v(code_num, sem, credits, kind)
JOIN public.subjects s ON s.code = 'SUBJ-' || (100+v.code_num)::text
JOIN public.faculties f ON f.code = 'FIQ'
JOIN public.curriculum_plans cp ON cp.faculty_id = f.id AND cp.name LIKE 'Нақшаи таълимии%2026-2027'
WHERE NOT EXISTS (SELECT 1 FROM public.curriculum_subjects cs WHERE cs.curriculum_plan_id = cp.id AND cs.subject_id = s.id);

INSERT INTO public.curriculum_subjects (curriculum_plan_id, subject_id, semester_number, credits, exam_type, lecture_hours, seminar_hours, lab_hours, srs_hours, weeks, is_elective)
SELECT cp.id, s.id, v.sem, v.credits, v.kind::public.exam_type,
       round(v.credits * 30 * 0.40), round(v.credits * 30 * 0.25), 0, round(v.credits * 30 * 0.35), 15, false
FROM (VALUES
  (1,1,4,'exam'),(2,1,2,'exam'),(3,1,2,'exam'),(4,1,3,'exam'),(5,1,2,'exam'),(6,1,3,'exam'),
  (7,2,4,'exam'),(8,2,2,'exam'),(9,2,2,'credit'),(10,2,2,'exam'),(11,2,3,'exam'),(12,2,2,'exam'),
  (13,3,2,'exam'),(14,3,2,'exam'),(15,3,3,'exam'),(16,3,3,'exam'),(17,3,2,'exam'),(18,3,2,'exam'),
  (19,4,2,'exam'),(20,4,3,'exam'),(21,4,3,'exam'),(22,4,3,'exam'),(23,4,2,'exam'),(24,4,2,'coursework'),
  (25,5,3,'exam'),(26,5,2,'exam'),(27,5,2,'exam'),(28,5,3,'exam'),(29,5,2,'exam'),(30,5,2,'exam'),(31,5,2,'exam'),
  (32,6,3,'exam'),(33,6,3,'exam'),(34,6,2,'exam'),(35,6,1,'coursework'),(36,6,3,'differentiated_credit'),(37,6,2,'exam'),(38,6,2,'exam')
) AS v(code_num, sem, credits, kind)
JOIN public.subjects s ON s.code = 'SUBJ-' || (200+v.code_num)::text
JOIN public.faculties f ON f.code = 'FFL'
JOIN public.curriculum_plans cp ON cp.faculty_id = f.id AND cp.name LIKE 'Нақшаи таълимии%2026-2027'
WHERE NOT EXISTS (SELECT 1 FROM public.curriculum_subjects cs WHERE cs.curriculum_plan_id = cp.id AND cs.subject_id = s.id);

INSERT INTO public.curriculum_subjects (curriculum_plan_id, subject_id, semester_number, credits, exam_type, lecture_hours, seminar_hours, lab_hours, srs_hours, weeks, is_elective)
SELECT cp.id, s.id, v.sem, v.credits, v.kind::public.exam_type,
       round(v.credits * 30 * 0.40), round(v.credits * 30 * 0.25), 0, round(v.credits * 30 * 0.35), 15, false
FROM (VALUES
  (1,1,2,'exam'),(2,1,4,'exam'),(3,1,2,'exam'),(4,1,3,'exam'),(5,1,4,'exam'),(6,1,2,'exam'),
  (7,2,4,'exam'),(8,2,2,'exam'),(9,2,2,'credit'),(10,2,4,'exam'),(11,2,3,'exam'),(12,2,2,'exam'),
  (13,3,2,'exam'),(14,3,2,'exam'),(15,3,3,'exam'),(16,3,3,'exam'),(17,3,3,'exam'),(18,3,3,'exam'),
  (19,4,2,'exam'),(20,4,3,'exam'),(21,4,3,'exam'),(22,4,3,'exam'),(23,4,2,'exam'),(24,4,2,'coursework'),
  (25,5,3,'exam'),(26,5,3,'exam'),(27,5,2,'exam'),(28,5,2,'exam'),(29,5,2,'exam'),(30,5,3,'exam'),(31,5,2,'exam'),
  (32,6,2,'exam'),(33,6,3,'exam'),(34,6,2,'exam'),(35,6,1,'coursework'),(36,6,3,'differentiated_credit'),(37,6,2,'exam'),(38,6,2,'exam')
) AS v(code_num, sem, credits, kind)
JOIN public.subjects s ON s.code = 'SUBJ-' || (300+v.code_num)::text
JOIN public.faculties f ON f.code = 'FTX'
JOIN public.curriculum_plans cp ON cp.faculty_id = f.id AND cp.name LIKE 'Нақшаи таълимии%2026-2027'
WHERE NOT EXISTS (SELECT 1 FROM public.curriculum_subjects cs WHERE cs.curriculum_plan_id = cp.id AND cs.subject_id = s.id);

-- ── teacher_loads: 4 subjects per group per semester, teacher round-robin ──
WITH group_subject AS (
  SELECT g.id AS group_id, g.faculty_id, g.course, s.id AS subject_id,
         row_number() OVER (PARTITION BY g.id ORDER BY s.code) AS srn
  FROM public.groups g
  JOIN public.departments d ON d.faculty_id = g.faculty_id
  JOIN public.subjects s ON s.department_id = d.id
  WHERE g.code LIKE 'GRP-%' AND s.code LIKE 'SUBJ-%'
),
picked AS (
  SELECT group_id, faculty_id, course, subject_id,
         row_number() OVER (PARTITION BY group_id ORDER BY srn) AS rn
  FROM group_subject
  WHERE srn <= 20  -- cap the candidate pool per group before picking 4
),
chosen AS (
  SELECT group_id, faculty_id, course, subject_id, rn
  FROM picked WHERE rn <= 4
),
teachers AS (
  SELECT ur.user_id, row_number() OVER (ORDER BY ur.granted_at) AS trn
  FROM public.user_roles ur JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.role = 'teacher' AND u.email LIKE '%@synthetic.smartums.local'
),
sem AS (SELECT id, row_number() OVER (ORDER BY type) AS srn2 FROM public.semesters
        WHERE academic_year_id = (SELECT id FROM public.academic_years WHERE name = '2026-2027'))
INSERT INTO public.teacher_loads (group_id, subject_id, teacher_id, semester_id, lecture_hours, seminar_hours, lab_hours, hours_per_week, status)
SELECT c.group_id, c.subject_id, t.user_id, sem.id, 2,
       CASE WHEN c.rn % 2 = 0 THEN 1 ELSE 0 END,
       CASE WHEN c.rn % 3 = 0 THEN 1 ELSE 0 END,
       2 + CASE WHEN c.rn % 2 = 0 THEN 1 ELSE 0 END + CASE WHEN c.rn % 3 = 0 THEN 1 ELSE 0 END,
       'confirmed'
FROM chosen c
CROSS JOIN sem
JOIN teachers t ON t.trn = 1 + ((c.rn + sem.srn2 + (SELECT count(*) FROM chosen c2 WHERE c2.group_id < c.group_id)) % (SELECT count(*) FROM teachers))
WHERE NOT EXISTS (
  SELECT 1 FROM public.teacher_loads tl
  WHERE tl.group_id = c.group_id AND tl.subject_id = c.subject_id AND tl.semester_id = sem.id
);

-- ── schedule_lessons: lecture + (seminar or lab) per teacher_load ──
WITH loads AS (
  SELECT tl.id AS load_id, tl.group_id, tl.subject_id, tl.teacher_id, tl.semester_id,
         tl.seminar_hours, tl.lab_hours,
         row_number() OVER (ORDER BY tl.id) AS rn
  FROM public.teacher_loads tl
  JOIN public.groups g ON g.id = tl.group_id AND g.code LIKE 'GRP-%'
),
slots AS (
  SELECT id AS time_slot_id, row_number() OVER (ORDER BY slot_number) AS srn FROM public.time_slots
),
weekdays AS (SELECT unnest(ARRAY['mon','tue','wed','thu','fri']::public.weekday[]) AS wd, generate_series(1,5) AS wrn),
units AS (
  -- lecture unit
  SELECT load_id, group_id, subject_id, teacher_id, semester_id, 'lecture'::text AS kind, (rn * 2 - 1) AS gidx FROM loads
  UNION ALL
  -- second unit: seminar if seminar_hours>0, else lab if lab_hours>0, else another lecture
  SELECT load_id, group_id, subject_id, teacher_id, semester_id,
         CASE WHEN seminar_hours > 0 THEN 'seminar' WHEN lab_hours > 0 THEN 'lab' ELSE 'lecture' END,
         (rn * 2) AS gidx
  FROM loads
),
placed AS (
  SELECT u.*,
         (SELECT wd FROM weekdays WHERE wrn = 1 + ((u.gidx - 1) % 5)) AS weekday,
         (SELECT time_slot_id FROM slots WHERE srn = 1 + (((u.gidx - 1) / 5) % (SELECT count(*) FROM slots))) AS time_slot_id
  FROM units u
),
roomed AS (
  SELECT p.*, row_number() OVER (PARTITION BY p.weekday, p.time_slot_id, p.kind ORDER BY p.gidx) AS room_rn
  FROM placed p
),
room_assigned AS (
  SELECT r.group_id, r.subject_id, r.teacher_id, r.semester_id, r.time_slot_id, r.weekday, r.kind, r.gidx, c.id AS classroom_id
  FROM roomed r
  JOIN LATERAL (
    SELECT id FROM public.classrooms
    WHERE type = (CASE WHEN r.kind = 'lecture' THEN 'lecture' WHEN r.kind = 'lab' THEN 'laboratory' ELSE 'seminar' END)::public.classroom_type
      AND number::int BETWEEN 101 AND 128
    ORDER BY number
    OFFSET (r.room_rn - 1) % GREATEST(1, (SELECT count(*) FROM public.classrooms WHERE type = (CASE WHEN r.kind = 'lecture' THEN 'lecture' WHEN r.kind = 'lab' THEN 'laboratory' ELSE 'seminar' END)::public.classroom_type AND number::int BETWEEN 101 AND 128))
    LIMIT 1
  ) c ON true
),
filtered AS (
  SELECT ra.*,
         row_number() OVER (PARTITION BY ra.semester_id, ra.teacher_id, ra.weekday, ra.time_slot_id ORDER BY ra.gidx) as t_conf,
         row_number() OVER (PARTITION BY ra.semester_id, ra.group_id, ra.weekday, ra.time_slot_id ORDER BY ra.gidx) as g_conf,
         row_number() OVER (PARTITION BY ra.semester_id, ra.classroom_id, ra.weekday, ra.time_slot_id ORDER BY ra.gidx) as c_conf
  FROM room_assigned ra
)
INSERT INTO public.schedule_lessons (group_id, subject_id, teacher_id, semester_id, classroom_id, time_slot_id, weekday, lesson_kind, week_type)
SELECT f.group_id, f.subject_id, f.teacher_id, f.semester_id, f.classroom_id, f.time_slot_id, f.weekday, f.kind, 'weekly'
FROM filtered f
WHERE f.t_conf = 1 AND f.g_conf = 1 AND f.c_conf = 1
  AND NOT EXISTS (
    SELECT 1 FROM public.schedule_lessons sl
    WHERE sl.group_id = f.group_id AND sl.subject_id = f.subject_id AND sl.semester_id = f.semester_id AND sl.lesson_kind = f.kind
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.schedule_lessons sl
    WHERE sl.semester_id = f.semester_id AND sl.weekday = f.weekday AND sl.time_slot_id = f.time_slot_id
      AND (sl.teacher_id = f.teacher_id OR sl.group_id = f.group_id OR sl.classroom_id = f.classroom_id)
  );

-- ── Minimal syllabi (one per teacher_load) ─────────────────
INSERT INTO public.syllabi (group_id, semester_id, subject_id, teacher_load_id, teacher_id, title, objectives, status)
SELECT tl.group_id, tl.semester_id, tl.subject_id, tl.id, tl.teacher_id,
       'Силлабуси ' || s.name_tg, 'Ҳадафи фан: азхудкунии мафҳумҳои асосии ' || s.name_tg || '.', 'approved'
FROM public.teacher_loads tl
JOIN public.subjects s ON s.id = tl.subject_id
JOIN public.groups g ON g.id = tl.group_id AND g.code LIKE 'GRP-%'
WHERE NOT EXISTS (SELECT 1 FROM public.syllabi sy WHERE sy.teacher_load_id = tl.id);

-- ── Sanity check ──────────────────────────────────────────
SELECT 'curriculum_plans' t, count(*)::text v FROM public.curriculum_plans WHERE name LIKE '%2026-2027'
UNION ALL SELECT 'curriculum_subjects', count(*)::text FROM public.curriculum_subjects cs JOIN public.curriculum_plans cp ON cp.id=cs.curriculum_plan_id WHERE cp.name LIKE '%2026-2027'
UNION ALL SELECT 'curriculum_subjects total credits per faculty', string_agg(f.code || '=' || tot::text, ', ')
  FROM (SELECT cp.faculty_id, sum(cs.credits) tot FROM public.curriculum_subjects cs JOIN public.curriculum_plans cp ON cp.id=cs.curriculum_plan_id WHERE cp.name LIKE '%2026-2027' GROUP BY cp.faculty_id) x
  JOIN public.faculties f ON f.id = x.faculty_id
UNION ALL SELECT 'teacher_loads', count(*)::text FROM public.teacher_loads tl JOIN public.groups g ON g.id=tl.group_id WHERE g.code LIKE 'GRP-%'
UNION ALL SELECT 'schedule_lessons', count(*)::text FROM public.schedule_lessons sl JOIN public.groups g ON g.id=sl.group_id WHERE g.code LIKE 'GRP-%'
UNION ALL SELECT 'syllabi', count(*)::text FROM public.syllabi sy JOIN public.groups g ON g.id=sy.group_id WHERE g.code LIKE 'GRP-%';
