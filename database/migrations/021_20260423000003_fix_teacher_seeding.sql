-- =============================================================================
-- SMART UMS — Fix Teacher Seeding Issues
-- This migration fixes the remaining teacher-subject-group connections
-- =============================================================================

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 1: Ensure teacher auth users exist                              │
-- └─────────────────────────────────────────────────────────────────────────┘

-- Create teacher auth users if they don't exist
-- Note: In production, these should be created via Supabase Dashboard
-- This is a fallback for development/demo purposes

DO $$
DECLARE
  teacher_emails TEXT[] := ARRAY[
    'teacher01@ums.tj', 'teacher02@ums.tj', 'teacher03@ums.tj', 'teacher04@ums.tj', 'teacher05@ums.tj',
    'teacher06@ums.tj', 'teacher07@ums.tj', 'teacher08@ums.tj', 'teacher09@ums.tj', 'teacher10@ums.tj',
    'teacher11@ums.tj', 'teacher12@ums.tj', 'teacher13@ums.tj', 'teacher14@ums.tj', 'teacher15@ums.tj'
  ];
  teacher_names TEXT[] := ARRAY[
    'Иванов И.', 'Петров П.', 'Сидоров С.', 'Кузнецов К.', 'Смирнов С.',
    'Попов П.', 'Васильев В.', 'Михайлов М.', 'Фёдоров Ф.', 'Новиков Н.',
    'Морозов М.', 'Волков В.', 'Алексеев А.', 'Лебедев Л.', 'Семёнов С.'
  ];
  i INTEGER;
  user_id UUID;
BEGIN
  -- Check if we can create auth users (only in development/demo)
  -- In production, this should be done via dashboard
  FOR i IN 1..array_length(teacher_emails, 1) LOOP
    -- Check if user already exists
    SELECT id INTO user_id
    FROM auth.users
    WHERE email = teacher_emails[i];

    IF user_id IS NULL THEN
      -- Try to create user (this may fail in production if not using service role)
      BEGIN
        INSERT INTO auth.users (
          instance_id,
          id,
          aud,
          role,
          email,
          encrypted_password,
          email_confirmed_at,
          invited_at,
          confirmation_token,
          confirmation_sent_at,
          recovery_token,
          recovery_sent_at,
          email_change_token_new,
          email_change,
          email_change_sent_at,
          last_sign_in_at,
          raw_app_meta_data,
          raw_user_meta_data,
          is_super_admin,
          created_at,
          updated_at,
          phone,
          phone_confirmed_at,
          phone_change,
          phone_change_token,
          phone_change_sent_at,
          email_change_token_current,
          email_change_confirm_status,
          banned_until,
          reauthentication_token,
          reauthentication_sent_at
        ) VALUES (
          '00000000-0000-0000-0000-000000000000'::uuid,
          gen_random_uuid(),
          'authenticated',
          'authenticated',
          teacher_emails[i],
          crypt('Teacher@2025!', gen_salt('bf')),
          now(),
          NULL,
          '',
          NULL,
          '',
          NULL,
          '',
          '',
          NULL,
          NULL,
          '{"provider": "email", "providers": ["email"]}',
          json_build_object(
            'first_name', split_part(teacher_names[i], ' ', 1),
            'last_name', split_part(teacher_names[i], ' ', 2),
            'locale', 'tg'
          ),
          false,
          now(),
          now(),
          NULL,
          NULL,
          '',
          '',
          '',
          '',
          0,
          NULL,
          NULL,
          NULL
        );

        RAISE NOTICE 'Created auth user: %', teacher_emails[i];
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Could not create auth user %: %', teacher_emails[i], SQLERRM;
        -- Continue with next user
      END;
    ELSE
      RAISE NOTICE 'Auth user already exists: %', teacher_emails[i];
    END IF;
  END LOOP;
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 2: Clean up existing teacher data                               │
-- └─────────────────────────────────────────────────────────────────────────┘

-- Remove orphaned teacher profiles and roles
DELETE FROM public.teacher_profiles
WHERE user_id NOT IN (SELECT id FROM auth.users);

DELETE FROM public.user_roles
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 3: Create/Update teacher profiles and roles                     │
-- └─────────────────────────────────────────────────────────────────────────┘

DO $$
DECLARE
  -- Faculty and department IDs
  v_fac_cs UUID; v_fac_ec UUID; v_fac_law UUID; v_fac_med UUID; v_fac_eng UUID;
  v_dept_cs1 UUID; v_dept_cs2 UUID; v_dept_ec1 UUID; v_dept_law1 UUID;
  v_dept_med1 UUID; v_dept_eng1 UUID;

  -- Teacher user IDs
  v_teachers UUID[];
  v_teacher_emails TEXT[] := ARRAY[
    'teacher01@ums.tj', 'teacher02@ums.tj', 'teacher03@ums.tj', 'teacher04@ums.tj', 'teacher05@ums.tj',
    'teacher06@ums.tj', 'teacher07@ums.tj', 'teacher08@ums.tj', 'teacher09@ums.tj', 'teacher10@ums.tj',
    'teacher11@ums.tj', 'teacher12@ums.tj', 'teacher13@ums.tj', 'teacher14@ums.tj', 'teacher15@ums.tj'
  ];
  v_teacher_names TEXT[] := ARRAY[
    'Иванов И.', 'Петров П.', 'Сидоров С.', 'Кузнецов К.', 'Смирнов С.',
    'Попов П.', 'Васильев В.', 'Михайлов М.', 'Фёдоров Ф.', 'Новиков Н.',
    'Морозов М.', 'Волков В.', 'Алексеев А.', 'Лебедев Л.', 'Семёнов С.'
  ];

  i INTEGER;
  v_user_id UUID;
  v_tp_id UUID;
BEGIN
  -- Get faculty IDs
  SELECT id INTO v_fac_cs FROM public.faculties WHERE code = 'CS' LIMIT 1;
  SELECT id INTO v_fac_ec FROM public.faculties WHERE code = 'EC' LIMIT 1;
  SELECT id INTO v_fac_law FROM public.faculties WHERE code = 'LAW' LIMIT 1;
  SELECT id INTO v_fac_med FROM public.faculties WHERE code = 'MED' LIMIT 1;
  SELECT id INTO v_fac_eng FROM public.faculties WHERE code = 'ENG' LIMIT 1;

  -- Get department IDs
  SELECT id INTO v_dept_cs1 FROM public.departments WHERE code = 'CS-01' LIMIT 1;
  SELECT id INTO v_dept_cs2 FROM public.departments WHERE code = 'CS-02' LIMIT 1;
  SELECT id INTO v_dept_ec1 FROM public.departments WHERE code = 'EC-01' LIMIT 1;
  SELECT id INTO v_dept_law1 FROM public.departments WHERE code = 'LW-01' LIMIT 1;
  SELECT id INTO v_dept_med1 FROM public.departments WHERE code = 'MD-01' LIMIT 1;
  SELECT id INTO v_dept_eng1 FROM public.departments WHERE code = 'EN-01' LIMIT 1;

  -- Collect teacher user IDs
  v_teachers := ARRAY[]::UUID[];
  FOR i IN 1..array_length(v_teacher_emails, 1) LOOP
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = v_teacher_emails[i];

    IF v_user_id IS NOT NULL THEN
      v_teachers := array_append(v_teachers, v_user_id);
      RAISE NOTICE 'Found teacher %: % (%)', i, v_teacher_emails[i], v_user_id;
    ELSE
      RAISE NOTICE 'Teacher not found: %', v_teacher_emails[i];
    END IF;
  END LOOP;

  RAISE NOTICE 'Found % teachers out of %', array_length(v_teachers, 1), array_length(v_teacher_emails, 1);

  -- Create profiles and roles for found teachers
  FOR i IN 1..LEAST(array_length(v_teachers, 1), 15) LOOP
    v_user_id := v_teachers[i];

    -- Create profile
    INSERT INTO public.profiles (user_id, locale, status)
    VALUES (v_user_id, 'tg', 'active')
    ON CONFLICT (user_id) DO NOTHING;

    -- Create user role based on teacher number
    CASE
      WHEN i BETWEEN 1 AND 5 THEN
        -- CS faculty teachers
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_cs, CASE WHEN i <= 3 THEN v_dept_cs1 ELSE v_dept_cs2 END)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;

      WHEN i BETWEEN 6 AND 8 THEN
        -- CS faculty (networks dept)
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_cs, v_dept_cs2)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;

      WHEN i BETWEEN 9 AND 10 THEN
        -- EC faculty
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_ec, v_dept_ec1)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;

      WHEN i BETWEEN 11 AND 12 THEN
        -- LAW faculty
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_law, v_dept_law1)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;

      WHEN i BETWEEN 13 AND 14 THEN
        -- MED faculty
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_med, v_dept_med1)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;

      ELSE
        -- ENG faculty
        INSERT INTO public.user_roles (user_id, role, faculty_id, department_id)
        VALUES (v_user_id, 'teacher', v_fac_eng, v_dept_eng1)
        ON CONFLICT (user_id, role) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          revoked_at = NULL;
    END CASE;

    -- Create teacher profile
    CASE
      WHEN i BETWEEN 1 AND 5 THEN
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_cs, CASE WHEN i <= 3 THEN v_dept_cs1 ELSE v_dept_cs2 END,
          CASE WHEN i <= 2 THEN 'Дотсент' WHEN i = 3 THEN 'Устод' ELSE 'Дотсент' END,
          CASE WHEN i = 1 THEN 'phd'::public.academic_degree ELSE 'master'::public.academic_degree END,
          36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;

      WHEN i BETWEEN 6 AND 8 THEN
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_cs, v_dept_cs2, 'Устод', 'master', 36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;

      WHEN i BETWEEN 9 AND 10 THEN
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_ec, v_dept_ec1, 'Дотсент', 'phd', 36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;

      WHEN i BETWEEN 11 AND 12 THEN
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_law, v_dept_law1, 'Профессор', 'phd', 36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;

      WHEN i BETWEEN 13 AND 14 THEN
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_med, v_dept_med1, 'Устод', 'master', 36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;

      ELSE
        INSERT INTO public.teacher_profiles (
          user_id, faculty_id, department_id, position, academic_degree,
          weekly_hours_limit, is_full_time
        ) VALUES (
          v_user_id, v_fac_eng, v_dept_eng1, 'Дотсент', 'bachelor', 36, true
        )
        ON CONFLICT (user_id) DO UPDATE SET
          faculty_id = EXCLUDED.faculty_id,
          department_id = EXCLUDED.department_id,
          position = EXCLUDED.position,
          academic_degree = EXCLUDED.academic_degree;
    END CASE;

    RAISE NOTICE 'Created teacher profile and role for: %', v_teacher_emails[i];
  END LOOP;

  RAISE NOTICE '✅ Teacher profiles and roles created/updated';
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 4: Create teacher-subject-group connections (teacher_load)     │
-- └─────────────────────────────────────────────────────────────────────────┘

DO $$
DECLARE
  -- IDs
  v_sem UUID;
  v_grp1 UUID; v_grp2 UUID; v_grp3 UUID; v_grp4 UUID; v_grp5 UUID; v_grp6 UUID;
  v_teachers UUID[];

  -- Subject IDs
  v_math1 UUID; v_math2 UUID; v_cs101 UUID; v_cs201 UUID; v_cs301 UUID;
  v_cs401 UUID; v_cs501 UUID; v_ec101 UUID; v_ec201 UUID; v_law101 UUID;
  v_law201 UUID; v_med101 UUID; v_med201 UUID; v_eng101 UUID; v_eng201 UUID;
BEGIN
  -- Get current semester
  SELECT id INTO v_sem FROM public.semesters WHERE is_current = true LIMIT 1;
  IF v_sem IS NULL THEN
    RAISE NOTICE '⚠️ No current semester found. Skipping teacher_load creation.';
    RETURN;
  END IF;

  -- Get group IDs
  SELECT id INTO v_grp1 FROM public.groups WHERE code = 'CS-101' LIMIT 1;
  SELECT id INTO v_grp2 FROM public.groups WHERE code = 'CS-201' LIMIT 1;
  SELECT id INTO v_grp3 FROM public.groups WHERE code = 'EC-101' LIMIT 1;
  SELECT id INTO v_grp4 FROM public.groups WHERE code = 'EC-201' LIMIT 1;
  SELECT id INTO v_grp5 FROM public.groups WHERE code = 'LW-101' LIMIT 1;
  SELECT id INTO v_grp6 FROM public.groups WHERE code = 'EN-101' LIMIT 1;

  -- Get subject IDs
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

  -- Get teacher user IDs (in order)
  SELECT array_agg(id ORDER BY email)
  INTO v_teachers
  FROM auth.users
  WHERE email LIKE 'teacher%@ums.tj' OR email LIKE 'teacher%@smart-ums.tj';

  IF v_teachers IS NULL OR array_length(v_teachers, 1) = 0 THEN
    RAISE NOTICE '⚠️ No teacher users found. Cannot create teacher_load records.';
    RETURN;
  END IF;

  RAISE NOTICE 'Found % teachers for teacher_load creation', array_length(v_teachers, 1);

  -- Create teacher_load records
  -- CS-101 group assignments
  IF array_length(v_teachers, 1) >= 1 AND v_grp1 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[1], v_math1, v_grp1, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[1], v_math2, v_grp1, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 2 AND v_grp1 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[2], v_cs101, v_grp1, v_sem, 18, 0, 36, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 3 AND v_grp1 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[3], v_cs501, v_grp1, v_sem, 18, 18, 9, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  -- CS-201 group assignments
  IF array_length(v_teachers, 1) >= 4 AND v_grp2 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[4], v_cs201, v_grp2, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 5 AND v_grp2 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[5], v_cs301, v_grp2, v_sem, 18, 0, 36, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 6 AND v_grp2 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[6], v_cs401, v_grp2, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 3 AND v_grp2 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[3], v_cs501, v_grp2, v_sem, 18, 18, 9, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  -- EC groups (if teachers 9-10 exist)
  IF array_length(v_teachers, 1) >= 9 AND v_grp3 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[9], v_ec101, v_grp3, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 10 AND v_grp3 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[10], v_ec201, v_grp3, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 1 AND v_grp3 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[1], v_math1, v_grp3, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  -- LAW groups (if teachers 11-12 exist)
  IF array_length(v_teachers, 1) >= 11 AND v_grp5 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[11], v_law101, v_grp5, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 12 AND v_grp5 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[12], v_law201, v_grp5, v_sem, 36, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  -- ENG/MED groups (using EN-101 as placeholder)
  IF array_length(v_teachers, 1) >= 15 AND v_grp6 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES
      (v_teachers[15], v_eng101, v_grp6, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[15], v_eng201, v_grp6, v_sem, 36, 18, 0, 'confirmed'),
      (v_teachers[1], v_math1, v_grp6, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 13 AND v_grp6 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[13], v_med101, v_grp6, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  IF array_length(v_teachers, 1) >= 14 AND v_grp6 IS NOT NULL THEN
    INSERT INTO public.teacher_loads (teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, status)
    VALUES (v_teachers[14], v_med201, v_grp6, v_sem, 18, 18, 0, 'confirmed')
    ON CONFLICT (teacher_id, subject_id, group_id, semester_id) DO UPDATE SET
      lecture_hours = EXCLUDED.lecture_hours,
      seminar_hours = EXCLUDED.seminar_hours,
      lab_hours = EXCLUDED.lab_hours,
      status = 'confirmed';
  END IF;

  RAISE NOTICE '✅ Teacher-subject-group connections (teacher_load) created/updated';
END;
$$;

-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ ҚАДАМИ 5: Verification query                                           │
-- └─────────────────────────────────────────────────────────────────────────┘

SELECT
  'Summary' as section,
  COUNT(*) as total
FROM (
  SELECT 1 FROM public.teacher_profiles
  UNION ALL
  SELECT 1 FROM public.user_roles WHERE role = 'teacher' AND revoked_at IS NULL
  UNION ALL
  SELECT 1 FROM public.teacher_loads WHERE status = 'confirmed'
) t

UNION ALL

SELECT
  'Details' as section,
  COUNT(*) as total
FROM (
  SELECT 'teacher_profiles' as type, COUNT(*) as cnt FROM public.teacher_profiles
  UNION ALL
  SELECT 'user_roles_teacher', COUNT(*) FROM public.user_roles WHERE role = 'teacher' AND revoked_at IS NULL
  UNION ALL
  SELECT 'teacher_loads_total', COUNT(*) FROM public.teacher_loads
  UNION ALL
  SELECT 'teacher_loads_confirmed', COUNT(*) FROM public.teacher_loads WHERE status = 'confirmed'
  UNION ALL
  SELECT 'subjects', COUNT(*) FROM public.subjects WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'groups', COUNT(*) FROM public.groups WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'faculties', COUNT(*) FROM public.faculties WHERE deleted_at IS NULL
  UNION ALL
  SELECT 'departments', COUNT(*) FROM public.departments WHERE deleted_at IS NULL
) t;