-- Group -> curriculum_plan linking for Semester 1, Academic Year 2026-2027
-- Target semester: 87a5bbdc-b04a-498e-a879-d5ad85b306be (autumn, 2026-09-01..2026-12-25)
--
-- Links each group to its real curriculum_plan by (faculty_id, enrollment_year)
-- and derives curriculum_semester_number = 2*(2026 - enrollment_year) + 1 (autumn
-- = the odd-numbered semester of that academic year), matching the same ordinal
-- derivation already used by rector/transcript/useTranscriptData.ts elsewhere in
-- this app. Every group gets a group_schedule_configs row (shift/weekdays are
-- needed by the scheduler regardless of curriculum linkage); curriculum_plan_id
-- stays NULL for groups whose faculty has no curriculum_plans row for their real
-- enrollment_year -- that is genuinely missing data, not something to invent here.
--
-- MISSING curriculum_plans (real gap, not fabricated): FIT has no admission_year=2023
-- plan; FIQ/FFL/FTX have ONLY an admission_year=2026 plan each (none for 2023/2024/2025).
-- 13 of 31 groups are affected -- see the report for the exact list.

-- GRP-016 (FIT-SS-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0016-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-024 (FIT-KX-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0024-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- CS-201 (CS-201 (Кибербехатарӣ)) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('c3e0dc01-c22c-4d49-a732-453fc14c74e1', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- FIT-201 (FIT-201) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('99999999-9999-9999-9999-999999999904', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- FIT-202 (FIT-202) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('99999999-9999-9999-9999-999999999905', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-015 (FIT-KX-2024/3) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0015-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-007 (FIT-SS-2024/3) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0007-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-023 (FIT-KS-2024/3) - enrollment_year=2024 -> curriculum_semester_number=5
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0023-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888801', 5)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- FIT-101 (FIT-101) - enrollment_year=2025 -> curriculum_semester_number=3
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('99999999-9999-9999-9999-999999999901', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888802', 3)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- FIT-102 (FIT-102) - enrollment_year=2025 -> curriculum_semester_number=3
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('99999999-9999-9999-9999-999999999902', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888802', 3)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- FIT-103 (FIT-103) - enrollment_year=2025 -> curriculum_semester_number=3
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('99999999-9999-9999-9999-999999999903', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888802', 3)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-014 (FIT-KS-2025/2) - enrollment_year=2025 -> curriculum_semester_number=3
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0014-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888802', 3)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-006 (FIT-KX-2025/2) - enrollment_year=2025 -> curriculum_semester_number=3
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0006-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '88888888-8888-8888-8888-888888888802', 3)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-005 (FIT-KS-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0005-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000001', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-025 (FIT-SS-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0025-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000001', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-004 (FIQ-MJ-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0004-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-012 (FIQ-IQ-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0012-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-003 (FIQ-IQ-2024/3) - enrollment_year=2024 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0003-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-022 (FIQ-MJ-2025/2) - enrollment_year=2025 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0022-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-021 (FIQ-IQ-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0021-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000002', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-013 (FIQ-MJ-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0013-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000002', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-020 (FFL-XR-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0020-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-019 (FFL-TJ-2024/3) - enrollment_year=2024 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0019-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-011 (FFL-XR-2024/3) - enrollment_year=2024 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0011-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-002 (FFL-XR-2025/2) - enrollment_year=2025 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0002-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-010 (FFL-TJ-2025/2) - enrollment_year=2025 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0010-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-001 (FFL-TJ-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0001-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000003', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-008 (FTX-EN-2023/4) - enrollment_year=2023 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0008-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-018 (FTX-MX-2025/2) - enrollment_year=2025 -> MISSING curriculum_plan, config only
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays)
VALUES ('44440000-0000-0000-0018-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[])
ON CONFLICT (group_id, semester_id) DO NOTHING;

-- GRP-009 (FTX-MX-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0009-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000004', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;

-- GRP-017 (FTX-EN-2026/1) - enrollment_year=2026 -> curriculum_semester_number=1
INSERT INTO public.group_schedule_configs (group_id, semester_id, shift, selected_weekdays, curriculum_plan_id, curriculum_semester_number)
VALUES ('44440000-0000-0000-0017-000000000001', '87a5bbdc-b04a-498e-a879-d5ad85b306be', 'shift1', ARRAY['mon','tue','wed','thu','fri']::weekday[], '77770000-0000-0000-0000-000000000004', 1)
ON CONFLICT (group_id, semester_id) DO UPDATE SET
  curriculum_plan_id = EXCLUDED.curriculum_plan_id,
  curriculum_semester_number = EXCLUDED.curriculum_semester_number;
