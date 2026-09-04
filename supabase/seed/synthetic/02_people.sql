-- ============================================================
-- SMART UMS — Synthetic Seed, Step 2/6: People
-- Creates auth.users (→ profiles cascades via the on_auth_user_created
-- trigger) + user_roles + students, for ~70 teachers and ~800 students.
-- All emails end in @synthetic.smartums.local — filter/delete by that
-- domain any time to remove every synthetic person cleanly.
--
-- TEST FIRST: before running the full batch, sanity-check with a tiny
-- slice by temporarily changing `generate_series(1, 70)` to `(1, 3)`
-- and `generate_series(1, 800)` to `(1, 5)` below, run just this file,
-- and confirm `SELECT * FROM public.profiles WHERE email LIKE '%@synthetic.smartums.local'`
-- looks right before running the full size.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
  first_m text[] := ARRAY['Аҳмад','Ҷамшед','Фарҳод','Ориён','Сӯҳроб','Далер','Хуршед','Умед','Наврӯз','Шароф','Бахтиёр','Рустам','Меҳроб','Сомон','Зафар','Илҳом','Сайфиддин','Абдулло','Комрон','Диловар'];
  first_f text[] := ARRAY['Гулнора','Зарина','Нигина','Фарзона','Мадина','Шаҳноза','Дилноза','Нилуфар','Ситора','Малика','Парвина','Наргис','Мунира','Тахмина','Зулфия','Саодат','Гулбаҳор','Хосият','Ойгул','Рухшона'];
  last_n text[] := ARRAY['Раҳимов','Каримов','Назаров','Юсупов','Сафаров','Расулов','Қосимов','Шарипов','Ҳакимов','Абдуллоев','Исмоилов','Латифов','Одинаев','Файзуллоев','Ғаффоров','Собиров','Турсунов','Ҳолматов','Давлатов','Юлдошев'];
BEGIN
  -- ── 70 teachers ─────────────────────────────────────────
  FOR i IN 1..70 LOOP
    DECLARE
      v_uid uuid := gen_random_uuid();
      v_fn text; v_ln text; v_email text := 'teacher' || lpad(i::text,4,'0') || '@synthetic.smartums.local';
      v_is_f boolean := (i % 3 = 0);
    BEGIN
      IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN CONTINUE; END IF;
      v_fn := CASE WHEN v_is_f THEN first_f[1 + (i % array_length(first_f,1))] ELSE first_m[1 + (i % array_length(first_m,1))] END;
      v_ln := last_n[1 + (i % array_length(last_n,1))] || CASE WHEN v_is_f THEN 'а' ELSE '' END;

      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        is_sso_user, is_anonymous
      ) VALUES (
        '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
        v_email, crypt('Synthetic-' || v_uid::text, gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('first_name', v_fn, 'last_name', v_ln, 'locale', 'tg'),
        '', '', '', '', false, false
      );

      INSERT INTO public.user_roles (user_id, role, granted_at)
      VALUES (v_uid, 'teacher', now());

      -- Every 5th teacher additionally becomes a curator (~14 curators, one per ~2 groups)
      IF i % 5 = 0 THEN
        INSERT INTO public.user_roles (user_id, role, granted_at) VALUES (v_uid, 'curator', now());
      END IF;
    END;
  END LOOP;

  -- ── 800 students ────────────────────────────────────────
  FOR i IN 1..800 LOOP
    DECLARE
      v_uid uuid := gen_random_uuid();
      v_fn text; v_ln text; v_email text := 'student' || lpad(i::text,4,'0') || '@synthetic.smartums.local';
      v_is_f boolean := (i % 2 = 0);
      v_group record;
      v_funding public.funding_type;
      v_social public.social_category;
    BEGIN
      IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN CONTINUE; END IF;

      SELECT id, faculty_id, course INTO v_group
      FROM public.groups WHERE code LIKE 'GRP-%'
      ORDER BY code OFFSET (i - 1) % 25 LIMIT 1;

      v_fn := CASE WHEN v_is_f THEN first_f[1 + (i % array_length(first_f,1))] ELSE first_m[1 + (i % array_length(first_m,1))] END;
      v_ln := last_n[1 + (i % array_length(last_n,1))] || CASE WHEN v_is_f THEN 'а' ELSE '' END;
      v_funding := (CASE WHEN i % 10 = 0 THEN 'grant' WHEN i % 10 <= 6 THEN 'contract' ELSE 'budget' END)::public.funding_type;
      v_social := (CASE WHEN i % 37 = 0 THEN 'orphan' WHEN i % 23 = 0 THEN 'half_orphan' WHEN i % 41 = 0 THEN 'disabled' ELSE 'none' END)::public.social_category;

      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        is_sso_user, is_anonymous
      ) VALUES (
        '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
        v_email, crypt('Synthetic-' || v_uid::text, gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('first_name', v_fn, 'last_name', v_ln, 'locale', 'tg'),
        '', '', '', '', false, false
      );

      INSERT INTO public.user_roles (user_id, role, granted_at)
      VALUES (v_uid, 'student', now());

      INSERT INTO public.students (
        user_id, student_id_number, faculty_id, group_id, course,
        admission_year, education_level, study_form, funding_type, social_category,
        status, gender, total_credits, total_credits_earned
      ) VALUES (
        v_uid, 'S2027-' || lpad(i::text,5,'0'), v_group.faculty_id, v_group.id, v_group.course,
        2027 - v_group.course, 'bachelor', 'full_time', v_funding, v_social,
        'active', CASE WHEN v_is_f THEN 'female' ELSE 'male' END, 240, 0
      );
    END;
  END LOOP;
END $$;

-- ── Assign curators to groups (one curator per ~2 groups, round-robin) ──
WITH curators AS (
  SELECT ur.user_id, row_number() OVER (ORDER BY ur.granted_at) AS rn
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.role = 'curator' AND u.email LIKE '%@synthetic.smartums.local'
),
grp AS (
  SELECT id, row_number() OVER (ORDER BY code) AS rn FROM public.groups WHERE code LIKE 'GRP-%'
)
UPDATE public.groups g
SET curator_id = c.user_id
FROM grp, curators c
WHERE g.id = grp.id
  AND c.rn = 1 + ((grp.rn - 1) % (SELECT count(*) FROM curators))
  AND g.curator_id IS NULL;

-- ── Sanity check ──────────────────────────────────────────
SELECT 'teachers' t, count(*) FROM public.user_roles ur JOIN auth.users u ON u.id=ur.user_id WHERE ur.role='teacher' AND u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'curators', count(*) FROM public.user_roles ur JOIN auth.users u ON u.id=ur.user_id WHERE ur.role='curator' AND u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'students (user_roles)', count(*) FROM public.user_roles ur JOIN auth.users u ON u.id=ur.user_id WHERE ur.role='student' AND u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'students (table)', count(*) FROM public.students s JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'profiles (cascade check)', count(*) FROM public.profiles p JOIN auth.users u ON u.id=p.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL SELECT 'groups with curator', count(*) FROM public.groups WHERE code LIKE 'GRP-%' AND curator_id IS NOT NULL;
