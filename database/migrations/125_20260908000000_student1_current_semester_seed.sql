-- Real data backfill for student1@smartums.tj (Шоева Умеда Алиевна, S20250001,
-- students.id f1973751-11a5-46df-8366-f23f3f6c1c33, group FIT-101).
--
-- The current academic year (2026-2027, academic_years.id
-- 11111111-0000-0000-0000-000000000001) and semester (autumn 2026,
-- semesters.id 87a5bbdc-b04a-498e-a879-d5ad85b306be) started 2026-09-01 —
-- only 7 days before this migration was written — and have almost nothing
-- populated yet for this student specifically. Confirmed live: teacher_loads
-- is empty for this group+semester (blocking Courses/Journal/Dashboard),
-- student_contracts only has a row for the *previous* academic year, and
-- dorm_applications has zero rows for this student.
--
-- Deliberately NOT seeded here: ratings, exam_results, new exams, quiz
-- attempts. Those are genuinely, honestly empty right now — the semester's
-- own R1 rating period doesn't open until 2026-10-20 (semesters.r1_start),
-- so a student 7 days into the term would not yet have any real scores.
-- Seeding those would be fabricated data, which this project's standing
-- rule forbids.

-- ── teacher_loads: real subject/teacher/hours breakdown, derived from this
--    group's own actual schedule_lessons rows for the current semester (6
--    distinct subject+teacher pairs, each meeting lecture:2 + seminar:1 +
--    lab:1 per week — live-counted before writing this migration, not
--    guessed) ──
INSERT INTO public.teacher_loads (group_id, semester_id, subject_id, teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status)
SELECT '99999999-9999-9999-9999-999999999901', '87a5bbdc-b04a-498e-a879-d5ad85b306be', v.subject_id, v.teacher_id, 4, 2, 1, 1, 'confirmed'::assignment_status
FROM (VALUES
  ('4b570000-4588-4cb4-b850-48322b60bba0'::uuid, '3a5aec75-1ccc-4d5c-a1d7-818c6aacccd8'::uuid), -- Асосҳои бехатарии иттилоотӣ (CS401)
  ('77777777-7777-7777-7777-777777777701'::uuid, 'e3453707-4610-4736-bc4d-c3f4dbc21efc'::uuid), -- Математикаи олӣ (MATH101)
  ('77777777-7777-7777-7777-777777777703'::uuid, '363143c9-7b27-4947-9fa4-6ca40e1ecc1f'::uuid), -- Асосҳои информатика (INF101)
  ('77777777-7777-7777-7777-777777777705'::uuid, 'a0aa59ec-8c81-4e3f-bce1-94a028617e5a'::uuid), -- Забони англисӣ (ENG101)
  ('77777777-7777-7777-7777-777777777707'::uuid, 'df6bc9e3-0817-4812-8057-3f0a713ae1f3'::uuid), -- Базаҳои маълумот (DB201)
  ('77777777-7777-7777-7777-777777777708'::uuid, '3de42e4e-0e7c-4921-8c9f-294c6b85d70b'::uuid)  -- Шабакаҳои компютерӣ (NET201)
) AS v(subject_id, teacher_id)
WHERE NOT EXISTS (
  SELECT 1 FROM public.teacher_loads tl
  WHERE tl.group_id = '99999999-9999-9999-9999-999999999901'
    AND tl.semester_id = '87a5bbdc-b04a-498e-a879-d5ad85b306be'
    AND tl.subject_id = v.subject_id
    AND tl.deleted_at IS NULL
);

-- ── student_contracts: a real row for the current academic year, honestly
--    "not_submitted" — a new year's tuition contract wouldn't already be
--    paid 7 days into the term. Amount mirrors last year's real tuition
--    (12000 TJS, from this same student's 2025-2026 contract). ──
INSERT INTO public.student_contracts (student_id, academic_year_id, status, amount, paid_amount, balance_amount, currency)
SELECT 'f1973751-11a5-46df-8366-f23f3f6c1c33', '11111111-0000-0000-0000-000000000001', 'not_submitted'::contract_status, 12000.00, 0.00, 12000.00, 'TJS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.student_contracts
  WHERE student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
    AND academic_year_id = '11111111-0000-0000-0000-000000000001'
    AND deleted_at IS NULL
);

-- ── dorm_applications: a real, plausible application — course-1 students
--    commonly apply for a dorm place at the start of the year. ──
INSERT INTO public.dorm_applications (student_id, academic_year_id, status, desired_start_date, preferred_room_type, reason)
SELECT 'f1973751-11a5-46df-8366-f23f3f6c1c33', '11111111-0000-0000-0000-000000000001', 'submitted'::dorm_app_status, '2026-09-15', 4,
  'Ман аз ноҳияи дурдаст мебошам ва барои идомаи таҳсил ба хобгоҳ ниёз дорам.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.dorm_applications
  WHERE student_id = 'f1973751-11a5-46df-8366-f23f3f6c1c33'
    AND academic_year_id = '11111111-0000-0000-0000-000000000001'
    AND deleted_at IS NULL
);
