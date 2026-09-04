-- ============================================================
-- SMART UMS — Synthetic Seed, Step 5/6: Attendance, ratings, exams,
-- final results, homework, NB records.
--
-- Every student gets a deterministic "risk band" from hashtext(user_id)
-- — ~12% "struggling" (lower attendance, lower grades, more NB), ~88%
-- "normal". This is what gives the dataset a real, non-trivial positive
-- class for risk prediction, instead of noise.
--
-- ⚠ Exams use a globally-unique timestamp per exam (spaced further
-- apart than duration_minutes) specifically so this NEVER collides with
-- the live trg_exams_conflict_check trigger on public.exams — do not
-- change the spacing logic without keeping that guarantee.
-- This is the largest file (attendance alone is ~300k-400k rows) —
-- expect it to take a minute or more.
-- ============================================================

-- ── Attendance ──────────────────────────────────────────────
-- ONE random draw per row (r.rnd) — a CASE chain of separate random() calls
-- would compound the probabilities instead of partitioning them.
-- Bands (risk = hashtext(user_id) % 100, deterministic per student):
--   risk < 6   critical    ~35% present, ~55% absent → crosses the >50% NB line
--   risk < 18  struggling  ~68% present, ~18% absent
--   else       normal      ~90% present,  ~3% absent
INSERT INTO public.attendance (student_id, lesson_instance_id, status, recorded_by)
SELECT s.id, li.id,
  (CASE
     WHEN risk.band = 'critical' THEN
       CASE WHEN r.rnd < 0.35 THEN 'present' WHEN r.rnd < 0.40 THEN 'late' WHEN r.rnd < 0.45 THEN 'excused' ELSE 'absent' END
     WHEN risk.band = 'struggling' THEN
       CASE WHEN r.rnd < 0.68 THEN 'present' WHEN r.rnd < 0.76 THEN 'late' WHEN r.rnd < 0.82 THEN 'excused' ELSE 'absent' END
     ELSE
       CASE WHEN r.rnd < 0.90 THEN 'present' WHEN r.rnd < 0.94 THEN 'late' WHEN r.rnd < 0.97 THEN 'excused' ELSE 'absent' END
   END)::public.attendance_status,
  sl.teacher_id
FROM public.lesson_instances li
JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
JOIN public.groups g ON g.id = sl.group_id AND g.code LIKE 'GRP-%'
JOIN public.students s ON s.group_id = g.id
CROSS JOIN LATERAL (SELECT random() AS rnd) r
CROSS JOIN LATERAL (SELECT CASE
    WHEN (abs(hashtext(s.user_id::text)) % 100) < 6  THEN 'critical'
    WHEN (abs(hashtext(s.user_id::text)) % 100) < 18 THEN 'struggling'
    ELSE 'normal' END AS band) risk
WHERE li.is_held = true
  AND NOT EXISTS (SELECT 1 FROM public.attendance a WHERE a.student_id = s.id AND a.lesson_instance_id = li.id);

-- ── Ratings (R1 + R2 per student × subject × semester) ─────
INSERT INTO public.ratings (student_id, subject_id, teacher_id, group_id, semester_id, kind, score, is_locked, locked_at)
SELECT s.id, tl.subject_id, tl.teacher_id, tl.group_id, tl.semester_id, k.kind::public.rating_kind,
  CASE
    WHEN (abs(hashtext(s.user_id::text)) % 100) < 12 THEN GREATEST(-1, LEAST(100, round(10 + random()*45)))   -- struggling: ~10-55
    ELSE                                                     round(55 + random()*40)                           -- normal: ~55-95
  END,
  true, now()
FROM public.teacher_loads tl
JOIN public.students s ON s.group_id = tl.group_id
CROSS JOIN (VALUES ('R1'), ('R2')) AS k(kind)
WHERE NOT EXISTS (SELECT 1 FROM public.ratings r WHERE r.student_id = s.id AND r.subject_id = tl.subject_id AND r.semester_id = tl.semester_id AND r.kind = k.kind::public.rating_kind);

-- ── Exams: one per (group, subject, semester), globally unique timestamp ──
WITH ex AS (
  SELECT tl.group_id, tl.subject_id, tl.teacher_id, tl.semester_id, sem.exam_start,
         row_number() OVER (PARTITION BY tl.semester_id ORDER BY tl.group_id, tl.subject_id) AS rn
  FROM public.teacher_loads tl
  JOIN public.semesters sem ON sem.id = tl.semester_id
  JOIN public.groups g ON g.id = tl.group_id AND g.code LIKE 'GRP-%'
),
timed AS (
  SELECT ex.*,
         (ex.exam_start::timestamp
           + ((ex.rn - 1) / 5) * interval '1 day'
           + (ARRAY['09:00','11:30','14:00','16:30','19:00']::time[])[1 + ((ex.rn - 1) % 5)]
         ) AS exam_ts
  FROM ex
)
INSERT INTO public.exams (group_id, subject_id, examiner_id, semester_id, classroom_id, exam_date, duration_minutes, session, status, is_published)
SELECT t.group_id, t.subject_id, t.teacher_id, t.semester_id, c.id, t.exam_ts, 90, 'regular', 'completed', true
FROM timed t
JOIN LATERAL (
  SELECT id FROM public.classrooms
  WHERE type = 'lecture' AND number::int BETWEEN 101 AND 128
  ORDER BY number OFFSET (t.rn - 1) % 10 LIMIT 1
) c ON true
WHERE NOT EXISTS (
  SELECT 1 FROM public.exams e WHERE e.group_id = t.group_id AND e.subject_id = t.subject_id AND e.semester_id = t.semester_id
);

-- ── Exam results ────────────────────────────────────────────
INSERT INTO public.exam_results (exam_id, student_id, score, is_absent, recorded_by)
SELECT e.id, s.id,
  CASE WHEN random() < 0.04 THEN NULL ELSE
    CASE WHEN (abs(hashtext(s.user_id::text)) % 100) < 12 THEN round(random()*45)       -- struggling: 0-45
         ELSE round(50 + random()*45) END                                                -- normal: 50-95
  END,
  random() < 0.04,
  e.examiner_id
FROM public.exams e
JOIN public.students s ON s.group_id = e.group_id
WHERE e.session = 'regular'
  AND NOT EXISTS (SELECT 1 FROM public.exam_results er WHERE er.exam_id = e.id AND er.student_id = s.id);

-- ── Final results: (R1+R2)/4 + E/2, matching the app's real formula ──
INSERT INTO public.final_results (student_id, subject_id, semester_id, r1_score, r2_score, exam_score, final_score, is_passed, letter_grade)
SELECT s.id, tl.subject_id, tl.semester_id,
  r1.score, r2.score, er.score,
  round(COALESCE(r1.score,0) / 4.0 + COALESCE(r2.score,0) / 4.0 + COALESCE(er.score,0) / 2.0, 1) AS final_score,
  (COALESCE(r1.score,0) / 4.0 + COALESCE(r2.score,0) / 4.0 + COALESCE(er.score,0) / 2.0) >= 50,
  CASE
    WHEN (COALESCE(r1.score,0)/4.0 + COALESCE(r2.score,0)/4.0 + COALESCE(er.score,0)/2.0) >= 90 THEN 'A'
    WHEN (COALESCE(r1.score,0)/4.0 + COALESCE(r2.score,0)/4.0 + COALESCE(er.score,0)/2.0) >= 80 THEN 'B'
    WHEN (COALESCE(r1.score,0)/4.0 + COALESCE(r2.score,0)/4.0 + COALESCE(er.score,0)/2.0) >= 70 THEN 'C'
    WHEN (COALESCE(r1.score,0)/4.0 + COALESCE(r2.score,0)/4.0 + COALESCE(er.score,0)/2.0) >= 60 THEN 'D'
    WHEN (COALESCE(r1.score,0)/4.0 + COALESCE(r2.score,0)/4.0 + COALESCE(er.score,0)/2.0) >= 50 THEN 'E'
    ELSE 'F'
  END
FROM public.teacher_loads tl
JOIN public.students s ON s.group_id = tl.group_id
JOIN public.ratings r1 ON r1.student_id = s.id AND r1.subject_id = tl.subject_id AND r1.semester_id = tl.semester_id AND r1.kind = 'R1'
JOIN public.ratings r2 ON r2.student_id = s.id AND r2.subject_id = tl.subject_id AND r2.semester_id = tl.semester_id AND r2.kind = 'R2'
LEFT JOIN public.exams e ON e.group_id = tl.group_id AND e.subject_id = tl.subject_id AND e.semester_id = tl.semester_id
LEFT JOIN public.exam_results er ON er.exam_id = e.id AND er.student_id = s.id
WHERE NOT EXISTS (SELECT 1 FROM public.final_results fr WHERE fr.student_id = s.id AND fr.subject_id = tl.subject_id AND fr.semester_id = tl.semester_id);

-- ── Homework: 3 assignments per teacher_load, submissions per student ──
INSERT INTO public.homework_assignments (group_id, subject_id, teacher_id, semester_id, title, due_date, max_score, status)
SELECT tl.group_id, tl.subject_id, tl.teacher_id, tl.semester_id,
       'Вазифаи хонагӣ ' || n || ' — ' || sub.name_tg, sem.start_date + (n * 21), 100, 'published'
FROM public.teacher_loads tl
JOIN public.subjects sub ON sub.id = tl.subject_id
JOIN public.semesters sem ON sem.id = tl.semester_id
CROSS JOIN generate_series(1,3) AS n
WHERE NOT EXISTS (
  SELECT 1 FROM public.homework_assignments ha
  WHERE ha.group_id = tl.group_id AND ha.subject_id = tl.subject_id AND ha.semester_id = tl.semester_id AND ha.title = 'Вазифаи хонагӣ ' || n || ' — ' || sub.name_tg
);

INSERT INTO public.homework_submissions (homework_id, student_id, status, score, submitted_at)
SELECT ha.id, s.id,
  CASE WHEN random() < 0.06 THEN 'submitted' ELSE 'graded' END::public.submission_status,
  CASE WHEN (abs(hashtext(s.user_id::text)) % 100) < 12 THEN round(30 + random()*40) ELSE round(65 + random()*35) END,
  ha.due_date::timestamp - (random() * interval '2 days')
FROM public.homework_assignments ha
JOIN public.students s ON s.group_id = ha.group_id
WHERE NOT EXISTS (SELECT 1 FROM public.homework_submissions hs WHERE hs.homework_id = ha.id AND hs.student_id = s.id);

-- ── NB records: attendance% per (student, subject, semester), NB if <60% ──
WITH att AS (
  SELECT s.id AS student_id, tl.subject_id, tl.semester_id,
         count(*) FILTER (WHERE a.status = 'present') AS present_cnt,
         count(*) AS total_cnt
  FROM public.teacher_loads tl
  JOIN public.students s ON s.group_id = tl.group_id
  JOIN public.schedule_lessons sl ON sl.group_id = tl.group_id AND sl.subject_id = tl.subject_id AND sl.semester_id = tl.semester_id
  JOIN public.lesson_instances li ON li.schedule_lesson_id = sl.id AND li.is_held = true
  JOIN public.attendance a ON a.lesson_instance_id = li.id AND a.student_id = s.id
  GROUP BY s.id, tl.subject_id, tl.semester_id
)
INSERT INTO public.nb_records (student_id, subject_id, semester_id, total_lessons, absence_count, is_nb, nb_declared_at)
SELECT student_id, subject_id, semester_id, total_cnt, total_cnt - present_cnt,
       (100.0 * present_cnt / GREATEST(1, total_cnt)) < 60,
       CASE WHEN (100.0 * present_cnt / GREATEST(1, total_cnt)) < 60 THEN now() ELSE NULL END
FROM att
WHERE NOT EXISTS (SELECT 1 FROM public.nb_records nb WHERE nb.student_id = att.student_id AND nb.subject_id = att.subject_id AND nb.semester_id = att.semester_id);

-- ── Sanity check ──────────────────────────────────────────
SELECT 'attendance' t, count(*) FROM public.attendance a JOIN public.students s ON s.id=a.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'ratings', count(*) FROM public.ratings r JOIN public.students s ON s.id=r.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'exams', count(*) FROM public.exams e JOIN public.groups g ON g.id=e.group_id WHERE g.code LIKE 'GRP-%'
UNION ALL SELECT 'exam_results', count(*) FROM public.exam_results er JOIN public.exams e ON e.id=er.exam_id JOIN public.groups g ON g.id=e.group_id WHERE g.code LIKE 'GRP-%'
UNION ALL SELECT 'final_results', count(*) FROM public.final_results fr JOIN public.students s ON s.id=fr.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'final_results failing', count(*) FROM public.final_results fr JOIN public.students s ON s.id=fr.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local' AND fr.is_passed = false
UNION ALL SELECT 'homework_assignments', count(*) FROM public.homework_assignments ha JOIN public.groups g ON g.id=ha.group_id WHERE g.code LIKE 'GRP-%'
UNION ALL SELECT 'homework_submissions', count(*) FROM public.homework_submissions hs JOIN public.students s ON s.id=hs.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'nb_records', count(*) FROM public.nb_records nb JOIN public.students s ON s.id=nb.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'nb_records is_nb=true', count(*) FROM public.nb_records nb JOIN public.students s ON s.id=nb.student_id JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local' AND nb.is_nb = true;
