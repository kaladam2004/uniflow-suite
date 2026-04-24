-- =============================================================================
-- SMART UMS — PRODUCTION READY DATABASE SETUP
-- Complete Teacher Seeding + Data Integrity Fixes
-- Run this in Supabase Dashboard → SQL Editor
-- =============================================================================

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 1: Clean up orphaned records                                      │
-- └─────────────────────────────────────────────────────────────────────────┘

-- Remove profiles with null user_id or users that don't exist
DELETE FROM public.profiles
WHERE user_id IS NULL
   OR user_id NOT IN (SELECT id FROM auth.users);

-- Remove orphaned teacher profiles
DELETE FROM public.teacher_profiles
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Remove orphaned user roles
DELETE FROM public.user_roles
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Remove orphaned teacher loads
DELETE FROM public.teacher_loads
WHERE teacher_id NOT IN (SELECT id FROM auth.users)
   OR subject_id NOT IN (SELECT id FROM public.subjects WHERE deleted_at IS NULL)
   OR group_id NOT IN (SELECT id FROM public.groups WHERE deleted_at IS NULL)
   OR semester_id NOT IN (SELECT id FROM public.semesters WHERE deleted_at IS NULL);

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 2: Create/Update Faculty, Departments, Groups, Subjects          │
-- └─────────────────────────────────────────────────────────────────────────┘

-- Ensure faculties exist
INSERT INTO public.faculties (code, name_tg, name_ru)
VALUES
  ('CS',  'Информатика ва технологияҳои иттилоотӣ', 'Информатика и ИТ'),
  ('EC',  'Иқтисодиёт ва менеҷмент',                'Экономика и менеджмент'),
  ('LAW', 'Ҳуқуқшиносӣ',                           'Юриспруденция'),
  ('MED', 'Тиб ва тандурустӣ',                      'Медицина'),
  ('ENG', 'Муҳандисӣ ва технология',                'Инженерия')
ON CONFLICT (code) DO NOTHING;

-- Ensure departments exist
INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'CS-01', 'Математика ва информатика', 'Математика и информатика'
FROM public.faculties f WHERE f.code = 'CS'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'CS-02', 'Шабакаҳо ва амнияти иттилоотӣ', 'Сети и ИБ'
FROM public.faculties f WHERE f.code = 'CS'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'EC-01', 'Иқтисодиёти умумӣ', 'Общая экономика'
FROM public.faculties f WHERE f.code = 'EC'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'LW-01', 'Ҳуқуқи гражданӣ', 'Гражданское право'
FROM public.faculties f WHERE f.code = 'LAW'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'MD-01', 'Биология ва тиббиёти асосӣ', 'Биология и медицина'
FROM public.faculties f WHERE f.code = 'MED'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.departments (faculty_id, code, name_tg, name_ru)
SELECT f.id, 'EN-01', 'Математикаи татбиқӣ ва физика', 'Прикладная математика и физика'
FROM public.faculties f WHERE f.code = 'ENG'
ON CONFLICT (faculty_id, code) DO NOTHING;

-- Ensure groups exist
INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'CS-101', 'CS-101 (1-курс А)', 1, 2025
FROM public.faculties f WHERE f.code = 'CS'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'CS-201', 'CS-201 (2-курс)', 2, 2024
FROM public.faculties f WHERE f.code = 'CS'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'EC-101', 'EC-101 (1-курс)', 1, 2025
FROM public.faculties f WHERE f.code = 'EC'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'EC-201', 'EC-201 (2-курс)', 2, 2024
FROM public.faculties f WHERE f.code = 'EC'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'LW-101', 'LW-101 (1-курс)', 1, 2025
FROM public.faculties f WHERE f.code = 'LAW'
ON CONFLICT (faculty_id, code) DO NOTHING;

INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year)
SELECT f.id, 'EN-101', 'EN-101 (1-курс)', 1, 2025
FROM public.faculties f WHERE f.code = 'ENG'
ON CONFLICT (faculty_id, code) DO NOTHING;

-- Ensure subjects exist
INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'MATH101', 'Математика-1', 'Математика-1', d.id
FROM public.departments d WHERE d.code = 'CS-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'MATH102', 'Математика-2', 'Математика-2', d.id
FROM public.departments d WHERE d.code = 'CS-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'CS101', 'Дастурнависии асосӣ', 'Основы программирования', d.id
FROM public.departments d WHERE d.code = 'CS-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'CS201', 'Алгоритмҳо ва сохтори маълумот', 'Алгоритмы и структуры данных', d.id
FROM public.departments d WHERE d.code = 'CS-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'CS301', 'Шабакаҳои компютерӣ', 'Компьютерные сети', d.id
FROM public.departments d WHERE d.code = 'CS-02'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'CS401', 'Амнияти иттилоотӣ', 'Информационная безопасность', d.id
FROM public.departments d WHERE d.code = 'CS-02'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'CS501', 'Базаи маълумот', 'Базы данных', d.id
FROM public.departments d WHERE d.code = 'CS-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'EC101', 'Иқтисодиёти умумӣ', 'Общая экономика', d.id
FROM public.departments d WHERE d.code = 'EC-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'EC201', 'Менеҷмент', 'Менеджмент', d.id
FROM public.departments d WHERE d.code = 'EC-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'LAW101', 'Ҳуқуқи конститутсионӣ', 'Конституционное право', d.id
FROM public.departments d WHERE d.code = 'LW-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'LAW201', 'Ҳуқуқи гражданӣ', 'Гражданское право', d.id
FROM public.departments d WHERE d.code = 'LW-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'MED101', 'Биологияи умумӣ', 'Общая биология', d.id
FROM public.departments d WHERE d.code = 'MD-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'MED201', 'Анатомия', 'Анатомия', d.id
FROM public.departments d WHERE d.code = 'MD-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'ENG101', 'Физикаи умумӣ', 'Общая физика', d.id
FROM public.departments d WHERE d.code = 'EN-01'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name_tg, name_ru, department_id)
SELECT 'ENG201', 'Механика', 'Механика', d.id
FROM public.departments d WHERE d.code = 'EN-01'
ON CONFLICT (code) DO NOTHING;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 3: Ensure current semester exists                                │
-- └─────────────────────────────────────────────────────────────────────────┘

-- Deactivate ALL existing current semesters first (only one can be current across all)
UPDATE public.semesters SET is_current = false WHERE is_current = true;

-- Deactivate any existing current academic year first (only one allowed)
UPDATE public.academic_years SET is_current = false WHERE is_current = true AND name != '2025-2026';

-- Create or update the 2025-2026 academic year
INSERT INTO public.academic_years (name, start_date, end_date, is_current)
VALUES ('2025-2026', '2025-09-01', '2026-06-30', true)
ON CONFLICT (name) DO UPDATE SET
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  is_current = true;

-- Ensure current semester exists
INSERT INTO public.semesters (academic_year_id, type, start_date, end_date, is_current)
SELECT ay.id, 'autumn'::public.semester_type, '2025-09-01', '2026-01-31', true
FROM public.academic_years ay WHERE ay.name = '2025-2026'
ON CONFLICT (academic_year_id, type) DO UPDATE SET
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  is_current = true;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 4: Create/Update Teacher Profiles and Roles from Auth Users      │
-- └─────────────────────────────────────────────────────────────────────────┘

DO $$
DECLARE
  v_fac_cs UUID; v_fac_ec UUID; v_fac_law UUID; v_fac_med UUID; v_fac_eng UUID;
  v_dept_cs1 UUID; v_dept_cs2 UUID; v_dept_ec1 UUID; v_dept_law1 UUID;
  v_dept_med1 UUID; v_dept_eng1 UUID;
  v_teachers UUID[];
  v_teacher_emails TEXT[];
  v_user_id UUID;
  i INTEGER;
BEGIN
  -- Get IDs
  SELECT id INTO v_fac_cs FROM public.faculties WHERE code = 'CS' LIMIT 1;
  SELECT id INTO v_fac_ec FROM public.faculties WHERE code = 'EC' LIMIT 1;
  SELECT id INTO v_fac_law FROM public.faculties WHERE code = 'LAW' LIMIT 1;
  SELECT id INTO v_fac_med FROM public.faculties WHERE code = 'MED' LIMIT 1;
  SELECT id INTO v_fac_eng FROM public.faculties WHERE code = 'ENG' LIMIT 1;

  SELECT id INTO v_dept_cs1 FROM public.departments WHERE code = 'CS-01' LIMIT 1;
  SELECT id INTO v_dept_cs2 FROM public.departments WHERE code = 'CS-02' LIMIT 1;
  SELECT id INTO v_dept_ec1 FROM public.departments WHERE code = 'EC-01' LIMIT 1;
  SELECT id INTO v_dept_law1 FROM public.departments WHERE code = 'LW-01' LIMIT 1;
  SELECT id INTO v_dept_med1 FROM public.departments WHERE code = 'MD-01' LIMIT 1;
  SELECT id INTO v_dept_eng1 FROM public.departments WHERE code = 'EN-01' LIMIT 1;

  -- Collect all teacher user IDs from auth
  SELECT array_agg(id ORDER BY email), array_agg(email ORDER BY email)
  INTO v_teachers, v_teacher_emails
  FROM auth.users
  WHERE email LIKE 'teacher%@%' AND email NOT LIKE '%@demo.%';

  IF v_teachers IS NULL OR array_length(v_teachers, 1) = 0 THEN
    RAISE NOTICE '⚠️  No teacher users found in auth.users';
    RETURN;
  END IF;

  RAISE NOTICE '✅ Processing % teachers', array_length(v_teachers, 1);

  -- Create profiles and roles for each teacher
  FOR i IN 1..LEAST(array_length(v_teachers, 1), 15) LOOP
    v_user_id := v_teachers[i];
    IF v_user_id IS NULL THEN CONTINUE; END IF;

    -- Ensure profile exists
    INSERT INTO public.profiles (user_id, locale, status)
    VALUES (v_user_id, 'tg', 'active')
    ON CONFLICT (user_id) DO UPDATE SET status = 'active';

    -- Assign role based on teacher index
    CASE
      WHEN i <= 5 THEN
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_cs, CASE WHEN i <= 3 THEN v_dept_cs1 ELSE v_dept_cs2 END, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_cs, CASE WHEN i <= 3 THEN v_dept_cs1 ELSE v_dept_cs2 END, 'Дотсент', 'master'::public.academic_degree, 36, true);

      WHEN i BETWEEN 6 AND 8 THEN
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_cs, v_dept_cs2, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_cs, v_dept_cs2, 'Устод', 'master'::public.academic_degree, 36, true);

      WHEN i BETWEEN 9 AND 10 THEN
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_ec, v_dept_ec1, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_ec, v_dept_ec1, 'Дотсент', 'phd'::public.academic_degree, 36, true);

      WHEN i BETWEEN 11 AND 12 THEN
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_law, v_dept_law1, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_law, v_dept_law1, 'Профессор', 'phd'::public.academic_degree, 36, true);

      WHEN i BETWEEN 13 AND 14 THEN
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_med, v_dept_med1, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_med, v_dept_med1, 'Устод', 'master'::public.academic_degree, 36, true);

      ELSE
        DELETE FROM public.user_roles WHERE user_id = v_user_id AND role = 'teacher';
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id, revoked_at)
        VALUES (v_user_id, 'teacher', v_fac_eng, v_dept_eng1, NULL);

        DELETE FROM public.teacher_profiles WHERE user_id = v_user_id;
        INSERT INTO public.teacher_profiles (user_id, faculty_id, department_id, position, academic_degree, weekly_hours_limit, is_full_time)
        VALUES (v_user_id, v_fac_eng, v_dept_eng1, 'Дотсент', 'bachelor'::public.academic_degree, 36, true);
    END CASE;

    RAISE NOTICE '  [%] ✓ %', i, v_teacher_emails[i];
  END LOOP;

  RAISE NOTICE '✅ Teacher profiles and roles complete';
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 5: Create Teacher Loads (teacher-subject-group assignments)      │
-- └─────────────────────────────────────────────────────────────────────────┘

DO $$
DECLARE
  v_sem UUID;
  v_grp1 UUID; v_grp2 UUID; v_grp3 UUID; v_grp4 UUID; v_grp5 UUID; v_grp6 UUID;
  v_math1 UUID; v_math2 UUID; v_cs101 UUID; v_cs201 UUID; v_cs301 UUID;
  v_cs401 UUID; v_cs501 UUID; v_ec101 UUID; v_ec201 UUID; v_law101 UUID;
  v_law201 UUID; v_med101 UUID; v_med201 UUID; v_eng101 UUID; v_eng201 UUID;
  v_teachers UUID[];
BEGIN
  SELECT id INTO v_sem FROM public.semesters WHERE is_current = true LIMIT 1;
  IF v_sem IS NULL THEN RAISE NOTICE '⚠️  No current semester'; RETURN; END IF;

  SELECT id INTO v_grp1 FROM public.groups WHERE code = 'CS-101' LIMIT 1;
  SELECT id INTO v_grp2 FROM public.groups WHERE code = 'CS-201' LIMIT 1;
  SELECT id INTO v_grp3 FROM public.groups WHERE code = 'EC-101' LIMIT 1;
  SELECT id INTO v_grp4 FROM public.groups WHERE code = 'EC-201' LIMIT 1;
  SELECT id INTO v_grp5 FROM public.groups WHERE code = 'LW-101' LIMIT 1;
  SELECT id INTO v_grp6 FROM public.groups WHERE code = 'EN-101' LIMIT 1;

  SELECT id INTO v_math1 FROM public.subjects WHERE code = 'MATH101' LIMIT 1;
  SELECT id INTO v_math2 FROM public.subjects WHERE code = 'MATH102' LIMIT 1;
  SELECT id INTO v_cs101 FROM public.subjects WHERE code = 'CS101' LIMIT 1;
  SELECT id INTO v_cs201 FROM public.subjects WHERE code = 'CS201' LIMIT 1;
  SELECT id INTO v_cs301 FROM public.subjects WHERE code = 'CS301' LIMIT 1;
  SELECT id INTO v_cs401 FROM public.subjects WHERE code = 'CS401' LIMIT 1;
  SELECT id INTO v_cs501 FROM public.subjects WHERE code = 'CS501' LIMIT 1;
  SELECT id INTO v_ec101 FROM public.subjects WHERE code = 'EC101' LIMIT 1;
  SELECT id INTO v_ec201 FROM public.subjects WHERE code = 'EC201' LIMIT 1;
  SELECT id INTO v_law101 FROM public.subjects WHERE code = 'LAW101' LIMIT 1;
  SELECT id INTO v_law201 FROM public.subjects WHERE code = 'LAW201' LIMIT 1;
  SELECT id INTO v_med101 FROM public.subjects WHERE code = 'MED101' LIMIT 1;
  SELECT id INTO v_med201 FROM public.subjects WHERE code = 'MED201' LIMIT 1;
  SELECT id INTO v_eng101 FROM public.subjects WHERE code = 'ENG101' LIMIT 1;
  SELECT id INTO v_eng201 FROM public.subjects WHERE code = 'ENG201' LIMIT 1;

  SELECT array_agg(id ORDER BY email)
  INTO v_teachers
  FROM auth.users
  WHERE email LIKE 'teacher%@%' AND email NOT LIKE '%@demo.%';

  IF v_teachers IS NULL OR array_length(v_teachers, 1) = 0 THEN RAISE NOTICE '⚠️  No teachers'; RETURN; END IF;

  -- CS-101
  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[1], v_math1, v_grp1, v_sem, 36, 18, 0, 'confirmed' WHERE v_teachers[1] IS NOT NULL AND v_math1 IS NOT NULL AND v_grp1 IS NOT NULL
  ON CONFLICT DO NOTHING;

  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[2], v_cs101, v_grp1, v_sem, 18, 0, 36, 'confirmed' WHERE v_teachers[2] IS NOT NULL AND v_cs101 IS NOT NULL AND v_grp1 IS NOT NULL
  ON CONFLICT DO NOTHING;

  -- CS-201
  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[4], v_cs201, v_grp2, v_sem, 18, 18, 0, 'confirmed' WHERE v_teachers[4] IS NOT NULL AND v_cs201 IS NOT NULL AND v_grp2 IS NOT NULL
  ON CONFLICT DO NOTHING;

  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[5], v_cs301, v_grp2, v_sem, 18, 0, 36, 'confirmed' WHERE v_teachers[5] IS NOT NULL AND v_cs301 IS NOT NULL AND v_grp2 IS NOT NULL
  ON CONFLICT DO NOTHING;

  -- EC
  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[9], v_ec101, v_grp3, v_sem, 36, 18, 0, 'confirmed' WHERE v_teachers[9] IS NOT NULL AND v_ec101 IS NOT NULL AND v_grp3 IS NOT NULL
  ON CONFLICT DO NOTHING;

  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[10], v_ec201, v_grp3, v_sem, 36, 18, 0, 'confirmed' WHERE v_teachers[10] IS NOT NULL AND v_ec201 IS NOT NULL AND v_grp3 IS NOT NULL
  ON CONFLICT DO NOTHING;

  -- LAW
  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[11], v_law101, v_grp5, v_sem, 36, 18, 0, 'confirmed' WHERE v_teachers[11] IS NOT NULL AND v_law101 IS NOT NULL AND v_grp5 IS NOT NULL
  ON CONFLICT DO NOTHING;

  INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  SELECT v_teachers[12], v_law201, v_grp5, v_sem, 36, 18, 0, 'confirmed' WHERE v_teachers[12] IS NOT NULL AND v_law201 IS NOT NULL AND v_grp5 IS NOT NULL
  ON CONFLICT DO NOTHING;

  RAISE NOTICE '✅ Teacher loads created';
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ STEP 6: Final Verification                                            │
-- └─────────────────────────────────────────────────────────────────────────┘

SELECT
  'REPORT' as section,
  'Teachers' as item,
  COUNT(*)::text as value
FROM public.teacher_profiles

UNION ALL

SELECT 'REPORT', 'Teacher Roles', COUNT(*)::text
FROM public.user_roles WHERE role = 'teacher' AND revoked_at IS NULL

UNION ALL

SELECT 'REPORT', 'Teacher Loads (confirmed)', COUNT(*)::text
FROM public.teacher_loads WHERE status = 'confirmed'

UNION ALL

SELECT 'REPORT', 'Subjects', COUNT(*)::text
FROM public.subjects WHERE deleted_at IS NULL

UNION ALL

SELECT 'REPORT', 'Groups', COUNT(*)::text
FROM public.groups WHERE deleted_at IS NULL

UNION ALL

SELECT 'REPORT', 'Faculties', COUNT(*)::text
FROM public.faculties WHERE deleted_at IS NULL

UNION ALL

SELECT 'REPORT', 'Departments', COUNT(*)::text
FROM public.departments WHERE deleted_at IS NULL

UNION ALL

SELECT 'REPORT', 'Current Semester', COALESCE((SELECT CONCAT('Autumn ', EXTRACT(YEAR FROM start_date)) FROM public.semesters WHERE is_current = true LIMIT 1), 'NONE')

ORDER BY section, item;