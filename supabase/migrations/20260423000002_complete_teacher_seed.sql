-- =============================================================================
-- SMART UMS — Complete Teacher Seed + teacher_load Fix
-- Supabase SQL Editor'да ин скриптро иҷро кунед
-- =============================================================================
-- МУҲИМ: Ин скрипт auth.users-ро бевосита тағйир намедиҳад.
-- Омӯзгорон аллакай Supabase Dashboard → Authentication → Users'дан
-- teacher01@ums.tj ... teacher15@ums.tj сифатида илова шудаанд деп фарз мекунем.
-- =============================================================================

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 1: Orphan маълумотро тоза кун                                    │
-- └─────────────────────────────────────────────────────────────────────────┘

DELETE FROM public.teacher_profiles
WHERE user_id NOT IN (SELECT id FROM auth.users);

DELETE FROM public.user_roles
WHERE user_id NOT IN (SELECT id FROM auth.users);

DELETE FROM public.profiles
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 2: Ёрдамчи функсия — teacher setup (idempotent)                 │
-- └─────────────────────────────────────────────────────────────────────────┘

CREATE OR REPLACE FUNCTION public._seed_ensure_teacher(
  p_user_id    UUID,
  p_faculty_id UUID,
  p_dept_id    UUID,
  p_position   TEXT,
  p_degree     public.academic_degree DEFAULT 'none'
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_tp_id UUID;
BEGIN
  -- 1) Profile
  INSERT INTO public.profiles (user_id, locale, status)
  VALUES (p_user_id, 'tg', 'active')
  ON CONFLICT (user_id) DO NOTHING;

  -- 2) user_roles — NULL-safe UPSERT:
  --    PostgreSQL-да NULL = NULL false, шунинг учун EXISTS билан текшираман
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role = 'teacher'
      AND faculty_id    IS NOT DISTINCT FROM p_faculty_id
      AND department_id IS NOT DISTINCT FROM p_dept_id
      AND group_id IS NULL
      AND revoked_at IS NULL
  ) THEN
    INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
    VALUES (p_user_id, 'teacher', p_faculty_id, p_dept_id)
    ON CONFLICT DO NOTHING;
  END IF;

  -- 3) teacher_profiles
  INSERT INTO public.teacher_profiles (
    user_id, faculty_id, department_id, position, academic_degree,
    weekly_hours_limit, is_full_time
  )
  VALUES (p_user_id, p_faculty_id, p_dept_id, p_position, p_degree, 36, true)
  ON CONFLICT (user_id) DO UPDATE SET
    faculty_id      = EXCLUDED.faculty_id,
    department_id   = EXCLUDED.department_id,
    position        = EXCLUDED.position,
    academic_degree = EXCLUDED.academic_degree,
    updated_at      = now()
  RETURNING id INTO v_tp_id;

  IF v_tp_id IS NULL THEN
    SELECT id INTO v_tp_id FROM public.teacher_profiles WHERE user_id = p_user_id;
  END IF;
  RETURN v_tp_id;
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 3–7: Асосий блок                                                 │
-- └─────────────────────────────────────────────────────────────────────────┘

DO $$
DECLARE
  -- Факултетҳо
  v_fac_cs    UUID; v_fac_ec UUID; v_fac_law UUID;
  v_fac_med   UUID; v_fac_eng UUID;

  -- Кафедраҳо
  v_dept_cs1 UUID; v_dept_cs2 UUID; v_dept_ec1  UUID;
  v_dept_law1 UUID; v_dept_med1 UUID; v_dept_eng1 UUID;

  -- Гурӯҳҳо
  v_grp1 UUID; v_grp2 UUID; v_grp3 UUID;
  v_grp4 UUID; v_grp5 UUID; v_grp6 UUID;

  -- Фанҳо — array sorted by code:
  -- [1]=CS101 [2]=CS201 [3]=CS301 [4]=CS401 [5]=CS501
  -- [6]=EC101 [7]=EC201 [8]=ENG101 [9]=ENG201
  -- [10]=LAW101 [11]=LAW201
  -- [12]=MATH101 [13]=MATH102
  -- [14]=MED101 [15]=MED201
  v_sub UUID[];

  -- Субъектларни алоҳида
  v_cs101  UUID; v_cs201  UUID; v_cs301 UUID; v_cs401 UUID; v_cs501 UUID;
  v_ec101  UUID; v_ec201  UUID;
  v_eng101 UUID; v_eng201 UUID;
  v_law101 UUID; v_law201 UUID;
  v_math1  UUID; v_math2  UUID;
  v_med101 UUID; v_med201 UUID;

  v_sem     UUID;
  v_teachers UUID[];
  v_t        UUID;
  v_tp_id    UUID;
  i          INTEGER;
BEGIN
  -- ── ФАКУЛТЕТҲО ──────────────────────────────────────────────────────────
  SELECT id INTO v_fac_cs  FROM public.faculties WHERE code = 'CS'  LIMIT 1;
  SELECT id INTO v_fac_ec  FROM public.faculties WHERE code = 'EC'  LIMIT 1;
  SELECT id INTO v_fac_law FROM public.faculties WHERE code = 'LAW' LIMIT 1;
  SELECT id INTO v_fac_med FROM public.faculties WHERE code = 'MED' LIMIT 1;
  SELECT id INTO v_fac_eng FROM public.faculties WHERE code = 'ENG' LIMIT 1;

  IF v_fac_cs IS NULL THEN
    INSERT INTO public.faculties (code, name_tg, name_ru) VALUES
      ('CS',  'Информатика ва технологияҳои иттилоотӣ', 'Информатика и ИТ'),
      ('EC',  'Иқтисодиёт ва менеҷмент',                'Экономика и менеджмент'),
      ('LAW', 'Ҳуқуқшиносӣ',                           'Юриспруденция'),
      ('MED', 'Тиб ва тандурустӣ',                      'Медицина'),
      ('ENG', 'Муҳандисӣ ва технология',                'Инженерия')
    ON CONFLICT (code) DO NOTHING;
    SELECT id INTO v_fac_cs  FROM public.faculties WHERE code = 'CS';
    SELECT id INTO v_fac_ec  FROM public.faculties WHERE code = 'EC';
    SELECT id INTO v_fac_law FROM public.faculties WHERE code = 'LAW';
    SELECT id INTO v_fac_med FROM public.faculties WHERE code = 'MED';
    SELECT id INTO v_fac_eng FROM public.faculties WHERE code = 'ENG';
  END IF;

  -- ── КАФЕДРАҲО ───────────────────────────────────────────────────────────
  INSERT INTO public.departments (faculty_id, code, name_tg, name_ru) VALUES
    (v_fac_cs,  'CS-01', 'Математика ва информатика',       'Математика и информатика'),
    (v_fac_cs,  'CS-02', 'Шабакаҳо ва амнияти иттилоотӣ',  'Сети и ИБ'),
    (v_fac_ec,  'EC-01', 'Иқтисодиёти умумӣ',              'Общая экономика'),
    (v_fac_law, 'LW-01', 'Ҳуқуқи гражданӣ',                'Гражданское право'),
    (v_fac_med, 'MD-01', 'Биология ва тиббиёти асосӣ',     'Биология и медицина'),
    (v_fac_eng, 'EN-01', 'Математикаи татбиқӣ ва физика',  'Прикладная математика и физика')
  ON CONFLICT (faculty_id, code) DO NOTHING;

  SELECT id INTO v_dept_cs1  FROM public.departments WHERE code = 'CS-01';
  SELECT id INTO v_dept_cs2  FROM public.departments WHERE code = 'CS-02';
  SELECT id INTO v_dept_ec1  FROM public.departments WHERE code = 'EC-01';
  SELECT id INTO v_dept_law1 FROM public.departments WHERE code = 'LW-01';
  SELECT id INTO v_dept_med1 FROM public.departments WHERE code = 'MD-01';
  SELECT id INTO v_dept_eng1 FROM public.departments WHERE code = 'EN-01';

  -- ── СИНФХОНАҲО ──────────────────────────────────────────────────────────
  INSERT INTO public.classrooms (building, number, capacity, type, faculty_id) VALUES
    ('A', '101', 40, 'lecture',  v_fac_cs),
    ('A', '102', 30, 'seminar',  v_fac_cs),
    ('A', '201', 25, 'computer', v_fac_cs),
    ('B', '101', 50, 'lecture',  v_fac_ec),
    ('B', '102', 30, 'seminar',  v_fac_ec),
    ('C', '101', 60, 'lecture',  v_fac_law)
  ON CONFLICT (building, number) DO NOTHING;

  -- ── АКАДЕМИК СОЛ + СЕМЕСТР ───────────────────────────────────────────────
  INSERT INTO public.academic_years (name, start_date, end_date, is_current)
  VALUES ('2025-2026', '2025-09-01', '2026-06-30', true)
  ON CONFLICT (name) DO NOTHING;

  INSERT INTO public.semesters (academic_year_id, type, start_date, end_date, is_current)
  SELECT ay.id, 'autumn'::public.semester_type, '2025-09-01', '2026-01-31', true
  FROM public.academic_years ay WHERE ay.name = '2025-2026'
  ON CONFLICT (academic_year_id, type) DO NOTHING;

  SELECT id INTO v_sem FROM public.semesters WHERE is_current = true LIMIT 1;

  -- ── ГУРӮҲҲО ──────────────────────────────────────────────────────────────
  INSERT INTO public.groups (faculty_id, code, name, course, enrollment_year) VALUES
    (v_fac_cs,  'CS-101', 'CS-101 (1-курс А)', 1, 2025),
    (v_fac_cs,  'CS-201', 'CS-201 (2-курс)',   2, 2024),
    (v_fac_ec,  'EC-101', 'EC-101 (1-курс)',   1, 2025),
    (v_fac_ec,  'EC-201', 'EC-201 (2-курс)',   2, 2024),
    (v_fac_law, 'LW-101', 'LW-101 (1-курс)',   1, 2025),
    (v_fac_eng, 'EN-101', 'EN-101 (1-курс)',   1, 2025)
  ON CONFLICT (faculty_id, code) DO NOTHING;

  SELECT id INTO v_grp1 FROM public.groups WHERE code = 'CS-101';
  SELECT id INTO v_grp2 FROM public.groups WHERE code = 'CS-201';
  SELECT id INTO v_grp3 FROM public.groups WHERE code = 'EC-101';
  SELECT id INTO v_grp4 FROM public.groups WHERE code = 'EC-201';
  SELECT id INTO v_grp5 FROM public.groups WHERE code = 'LW-101';
  SELECT id INTO v_grp6 FROM public.groups WHERE code = 'EN-101';

  -- ── ФАНҲО (15 та) ────────────────────────────────────────────────────────
  INSERT INTO public.subjects (code, name_tg, name_ru, department_id) VALUES
    ('MATH101', 'Математика-1',                    'Математика-1',                v_dept_cs1),
    ('MATH102', 'Математика-2',                    'Математика-2',                v_dept_cs1),
    ('CS101',   'Дастурнависии асосӣ',            'Основы программирования',     v_dept_cs1),
    ('CS201',   'Алгоритмҳо ва сохтори маълумот', 'Алгоритмы и структуры данных',v_dept_cs1),
    ('CS301',   'Шабакаҳои компютерӣ',            'Компьютерные сети',           v_dept_cs2),
    ('CS401',   'Амнияти иттилоотӣ',              'Информационная безопасность',  v_dept_cs2),
    ('CS501',   'Базаи маълумот',                 'Базы данных',                  v_dept_cs1),
    ('EC101',   'Иқтисодиёти умумӣ',              'Общая экономика',              v_dept_ec1),
    ('EC201',   'Менеҷмент',                       'Менеджмент',                  v_dept_ec1),
    ('LAW101',  'Ҳуқуқи конститутсионӣ',          'Конституционное право',        v_dept_law1),
    ('LAW201',  'Ҳуқуқи гражданӣ',               'Гражданское право',            v_dept_law1),
    ('MED101',  'Биологияи умумӣ',                'Общая биология',               v_dept_med1),
    ('MED201',  'Анатомия',                        'Анатомия',                     v_dept_med1),
    ('ENG101',  'Физикаи умумӣ',                  'Общая физика',                 v_dept_eng1),
    ('ENG201',  'Механика',                        'Механика',                     v_dept_eng1)
  ON CONFLICT (code) DO NOTHING;

  -- ID-ҳоро алоҳида гир (ORDER BY code ба тартиби ҳарфӣ)
  SELECT id INTO v_cs101  FROM public.subjects WHERE code = 'CS101';
  SELECT id INTO v_cs201  FROM public.subjects WHERE code = 'CS201';
  SELECT id INTO v_cs301  FROM public.subjects WHERE code = 'CS301';
  SELECT id INTO v_cs401  FROM public.subjects WHERE code = 'CS401';
  SELECT id INTO v_cs501  FROM public.subjects WHERE code = 'CS501';
  SELECT id INTO v_ec101  FROM public.subjects WHERE code = 'EC101';
  SELECT id INTO v_ec201  FROM public.subjects WHERE code = 'EC201';
  SELECT id INTO v_eng101 FROM public.subjects WHERE code = 'ENG101';
  SELECT id INTO v_eng201 FROM public.subjects WHERE code = 'ENG201';
  SELECT id INTO v_law101 FROM public.subjects WHERE code = 'LAW101';
  SELECT id INTO v_law201 FROM public.subjects WHERE code = 'LAW201';
  SELECT id INTO v_math1  FROM public.subjects WHERE code = 'MATH101';
  SELECT id INTO v_math2  FROM public.subjects WHERE code = 'MATH102';
  SELECT id INTO v_med101 FROM public.subjects WHERE code = 'MED101';
  SELECT id INTO v_med201 FROM public.subjects WHERE code = 'MED201';

  -- ── ОМӮЗГОРОНРО auth.users-дан гир ───────────────────────────────────────
  SELECT ARRAY_AGG(id ORDER BY email)
  INTO v_teachers
  FROM auth.users
  WHERE (email LIKE 'teacher%@ums.tj' OR email LIKE 'teacher%@smart-ums.tj');

  IF v_teachers IS NULL OR array_length(v_teachers, 1) = 0 THEN
    RAISE NOTICE '⚠️  Омӯзгорон дар auth.users ёфт нашуд!';
    RAISE NOTICE '   Supabase Dashboard → Authentication → Users → "Invite user"';
    RAISE NOTICE '   teacher01@ums.tj ... teacher15@ums.tj | пароль: Teacher@2025!';
    RETURN;
  END IF;

  RAISE NOTICE '✅ % та омӯзгор ёфт шуд', array_length(v_teachers, 1);

  -- ── Teacher PROFILES + USER_ROLES ─────────────────────────────────────────
  FOR i IN 1..LEAST(array_length(v_teachers, 1), 15) LOOP
    v_t := v_teachers[i];
    CASE
      WHEN i BETWEEN 1 AND 5  THEN v_tp_id := public._seed_ensure_teacher(v_t, v_fac_cs,  v_dept_cs1,  'Дотсент',   'master');
      WHEN i BETWEEN 6 AND 8  THEN v_tp_id := public._seed_ensure_teacher(v_t, v_fac_cs,  v_dept_cs2,  'Устод',     'master');
      WHEN i BETWEEN 9 AND 10 THEN v_tp_id := public._seed_ensure_teacher(v_t, v_fac_ec,  v_dept_ec1,  'Дотсент',   'phd');
      WHEN i BETWEEN 11 AND 12 THEN v_tp_id := public._seed_ensure_teacher(v_t, v_fac_law, v_dept_law1, 'Профессор', 'phd');
      WHEN i BETWEEN 13 AND 14 THEN v_tp_id := public._seed_ensure_teacher(v_t, v_fac_med, v_dept_med1, 'Устод',     'master');
      ELSE                         v_tp_id := public._seed_ensure_teacher(v_t, v_fac_eng, v_dept_eng1, 'Дотсент',   'bachelor');
    END CASE;
    RAISE NOTICE '  [%] teacher_profile+role OK: %', i, v_t;
  END LOOP;

  RAISE NOTICE '✅ teacher_profiles + user_roles илова шуд';

  -- ── TEACHER_LOADS ──────────────────────────────────────────────────────────
  IF v_sem IS NULL THEN
    RAISE NOTICE '⚠️  Ҷорӣ семестр ёфт нашуд. teacher_loads сохта нашуд.';
    RETURN;
  END IF;

  -- [t1] CS-101: MATH101, MATH102
  -- [t2] CS-101: CS101
  -- [t3] CS-101: CS501
  -- [t4] CS-201: CS201
  -- [t5] CS-201: CS301
  -- [t6] CS-201: CS401
  -- [t7] CS-101: CS301 (лаб)
  -- [t8] CS-201: CS501
  -- [t9]  EC-101 + EC-201: EC101
  -- [t10] EC-101 + EC-201: EC201
  -- [t1]  EC-101 + EN-101: MATH101 (бисёр гурӯҳ)
  -- [t11] LW-101: LAW101
  -- [t12] LW-101: LAW201
  -- [t13] MED: MED101
  -- [t14] MED: MED201
  -- [t15] EN-101: ENG101, ENG201

  INSERT INTO public.teacher_loads
    (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
  VALUES
    -- CS-101 гурӯҳ
    (v_teachers[1],  v_math1,  v_grp1, v_sem, 36, 18,  0, 'confirmed'),
    (v_teachers[1],  v_math2,  v_grp1, v_sem, 18, 18,  0, 'confirmed'),
    (v_teachers[2],  v_cs101,  v_grp1, v_sem, 18,  0, 36, 'confirmed'),
    (v_teachers[3],  v_cs501,  v_grp1, v_sem, 18, 18,  9, 'confirmed'),

    -- CS-201 гурӯҳ
    (v_teachers[4],  v_cs201,  v_grp2, v_sem, 18, 18,  0, 'confirmed'),
    (v_teachers[5],  v_cs301,  v_grp2, v_sem, 18,  0, 36, 'confirmed'),
    (v_teachers[6],  v_cs401,  v_grp2, v_sem, 18, 18,  0, 'confirmed'),
    (v_teachers[3],  v_cs501,  v_grp2, v_sem, 18, 18,  9, 'confirmed')
  ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
    status        = 'confirmed',
    lecture_hours = EXCLUDED.lecture_hours,
    seminar_hours = EXCLUDED.seminar_hours,
    lab_hours     = EXCLUDED.lab_hours;

  -- EC гурӯҳлар (фақат ≥9 омӯзгор мавҷуд бўлса)
  IF array_length(v_teachers, 1) >= 10 THEN
    INSERT INTO public.teacher_loads
      (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[9],  v_ec101, v_grp3, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[10], v_ec201, v_grp3, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[1],  v_math1, v_grp3, v_sem, 18, 18, 0, 'confirmed'),
      (v_teachers[9],  v_ec101, v_grp4, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[10], v_ec201, v_grp4, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      status = 'confirmed';
  END IF;

  -- LAW гурӯҳ (≥12 омӯзгор)
  IF array_length(v_teachers, 1) >= 12 THEN
    INSERT INTO public.teacher_loads
      (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[11], v_law101, v_grp5, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[12], v_law201, v_grp5, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      status = 'confirmed';
  END IF;

  -- ENG гурӯҳ (≥15 омӯзгор)
  IF array_length(v_teachers, 1) >= 15 THEN
    INSERT INTO public.teacher_loads
      (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[15], v_eng101, v_grp6, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[15], v_eng201, v_grp6, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[1],  v_math1,  v_grp6, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      status = 'confirmed';
  END IF;

  -- MED роли (≥13-14 омӯзгор)
  IF array_length(v_teachers, 1) >= 14 THEN
    -- MED омӯзгоронга MED-фанлар (гурӯҳ EN-101'ни вақтинча ишлатяпмиз)
    -- Аsl loyihada MED group bo'lsa, shu yerga qo'shing
    INSERT INTO public.teacher_loads
      (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[13], v_med101, v_grp6, v_sem, 18, 18, 0, 'confirmed'),
      (v_teachers[14], v_med201, v_grp6, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      status = 'confirmed';
  END IF;

  RAISE NOTICE '✅ teacher_loads сохта/янгиланд (confirmed)';
  RAISE NOTICE '═══════════════════════════════════════════════════';
  RAISE NOTICE '🎉 Teacher Seed МУВАФФАҚОНА тамом шуд!';
  RAISE NOTICE '   Семестр UUID: %', v_sem;
  RAISE NOTICE '═══════════════════════════════════════════════════';
END;
$$;

-- Ёрдамчи функсияро тоза кун
DROP FUNCTION IF EXISTS public._seed_ensure_teacher(UUID,UUID,UUID,TEXT,public.academic_degree);

-- =============================================================================
-- НАТИҶАРО ТАФТИШ КУН — ин SELECT-ро алоҳида run қилинг
-- =============================================================================
SELECT tbl AS "Ҷадвал", cnt AS "Сон"
FROM (
  SELECT 'teacher_profiles'        AS tbl, COUNT(*)::INT AS cnt FROM public.teacher_profiles
  UNION ALL
  SELECT 'user_roles (teacher)',     COUNT(*)::INT FROM public.user_roles WHERE role = 'teacher' AND revoked_at IS NULL
  UNION ALL
  SELECT 'teacher_loads',           COUNT(*)::INT FROM public.teacher_loads
  UNION ALL
  SELECT 'teacher_loads (confirmed)',COUNT(*)::INT FROM public.teacher_loads WHERE status = 'confirmed'
  UNION ALL
  SELECT 'subjects',                COUNT(*)::INT FROM public.subjects WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'groups',                  COUNT(*)::INT FROM public.groups   WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'students',                COUNT(*)::INT FROM public.students  WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'faculties',               COUNT(*)::INT FROM public.faculties WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'departments',             COUNT(*)::INT FROM public.departments WHERE deleted_at IS NULL
) t
ORDER BY tbl;
