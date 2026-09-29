-- TEMPLATE — DO NOT RUN AS-IS. Replace every <PLACEHOLDER> below with the
-- real CS-201 roster before executing in the Supabase SQL Editor.
--
-- Why this is a template, not a ready migration: CS-201 (Кибербехатарӣ,
-- id c3e0dc01-c22c-4d49-a732-453fc14c74e1, faculty FIT, course 2,
-- enrollment_year 2024) has a full 24-lesson schedule for Semester 1
-- 2026-2027 but 0 real students. Inventing plausible-looking names would
-- violate the "no fabricated data" rule this whole audit has been enforcing
-- — only you have the actual roster, so this file gives you the exact
-- insert shape (matching seed-users/index.ts's real student-creation
-- pattern: auth.users -> profiles -> students, one real transaction) with 3
-- illustrative rows to copy/extend to the group's real headcount.
--
-- Each student needs: a login email + temporary password, a full name, and
-- a student_id_number. Everything else below is a reasonable default you
-- can adjust per student (funding_type, study_form, etc.) if you know the
-- real values; leave as-is if you don't.

DO $$
DECLARE
  v_group_id     CONSTANT uuid := 'c3e0dc01-c22c-4d49-a732-453fc14c74e1'; -- CS-201, real, do not change
  v_faculty_id   CONSTANT uuid := '11111111-1111-1111-1111-111111111111'; -- FIT, real, do not change
  v_course       CONSTANT int  := 2;    -- real, matches the group's current course
  v_admission_yr CONSTANT int  := 2024; -- real, matches the group's enrollment_year
  v_password     CONSTANT text := 'Smart2026'; -- same demo/temp password convention as seed-users/index.ts
  v_user_id      uuid;
  v_student_row  RECORD;
BEGIN
  -- One row per real student. <email>/<first>/<last>/<middle>/<student_id_number>
  -- are the only fields that MUST come from the real roster; everything else
  -- has a placeholder default you can override per-row if you know it.
  FOR v_student_row IN
    SELECT * FROM (VALUES
      -- email                        , first_name    , last_name      , middle_name    , student_id_number
      ('<student1>@smartums.tj'::text, '<Ном1>'::text, '<Насаб1>'::text, '<Падар1>'::text, '<S2024XXXX>'::text),
      ('<student2>@smartums.tj'::text, '<Ном2>'::text, '<Насаб2>'::text, '<Падар2>'::text, '<S2024XXXX>'::text),
      ('<student3>@smartums.tj'::text, '<Ном3>'::text, '<Насаб3>'::text, '<Падар3>'::text, '<S2024XXXX>'::text)
      -- Add one row per real student above, comma-separated, same shape.
    ) AS t(email, first_name, last_name, middle_name, student_id_number)
  LOOP
    -- 1) auth.users (skip if that email already exists)
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_student_row.email) THEN
      INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
      VALUES (
        gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        v_student_row.email, crypt(v_password, gen_salt('bf')), now(),
        jsonb_build_object('first_name', v_student_row.first_name, 'last_name', v_student_row.last_name, 'middle_name', v_student_row.middle_name, 'locale', 'tg'),
        now(), now()
      )
      RETURNING id INTO v_user_id;
    ELSE
      SELECT id INTO v_user_id FROM auth.users WHERE email = v_student_row.email;
    END IF;

    -- 2) profiles
    INSERT INTO public.profiles (user_id, first_name, last_name, middle_name, email, locale, status, must_change_password)
    VALUES (v_user_id, v_student_row.first_name, v_student_row.last_name, v_student_row.middle_name, v_student_row.email, 'tg', 'active', true)
    ON CONFLICT (user_id) DO NOTHING;

    -- 3) user_roles (student, scoped to CS-201's group + faculty)
    INSERT INTO public.user_roles (user_id, role, faculty_id, group_id)
    SELECT v_user_id, 'student', v_faculty_id, v_group_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = v_user_id AND role = 'student' AND revoked_at IS NULL
    );

    -- 4) students row
    INSERT INTO public.students (
      user_id, student_id_number, group_id, faculty_id, course,
      study_form, funding_type, admission_year, status,
      education_level, social_category, citizenship,
      total_credits, total_credits_earned
    ) VALUES (
      v_user_id, v_student_row.student_id_number, v_group_id, v_faculty_id, v_course,
      'full_time', 'budget', v_admission_yr, 'active',
      'bachelor', 'none', 'TJ',
      60, 30 -- 30 = roughly one completed academic year (course 2) — adjust to real GPA-transcript data if known
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;
