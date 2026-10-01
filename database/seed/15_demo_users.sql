-- SMART UMS — the ONLY data to restore: 15 login users (one per role).
-- Run AFTER all migrations + functions. Password for all: Smart2026
-- Faculty/department scoping is not restored (no other data is kept).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE r record; v_uid uuid;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('superadmin@smartums.tj','super_admin','Супер','Админ'),
    ('rector@smartums.tj','rector','Эмомалӣ','Раҳмонов'),
    ('council@smartums.tj','academic_council','Парвиз','Олимов'),
    ('dean@smartums.tj','dean','Бахтиёр','Ҳайдаров'),
    ('vicedean@smartums.tj','vice_dean','Далер','Каримов'),
    ('hod@smartums.tj','head_of_department','Раҳим','Сафаров'),
    ('teacher1@smartums.tj','teacher','Каримҷон','Раҳимов'),
    ('curator@smartums.tj','curator','Гулноза','Қодирова'),
    ('student1@smartums.tj','student','Донишҷӯ','Якум'),
    ('parent@smartums.tj','parent','Файзалӣ','Бобоев'),
    ('registrar@smartums.tj','registrar','Тахмина','Назарова'),
    ('library@smartums.tj','librarian','Зебо','Раҳимова'),
    ('dorm@smartums.tj','dormitory_manager','Назар','Холов'),
    ('exam@smartums.tj','exam_manager','Усмон','Юсупов'),
    ('test@smartums.tj','test_center_admin','Шавкат','Шарипов')
  ) AS t(email, role, fn, ln)
  LOOP
    SELECT id INTO v_uid FROM auth.users WHERE email = r.email;
    IF v_uid IS NULL THEN
      v_uid := gen_random_uuid();
      INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      VALUES ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
        r.email, crypt('Smart2026', gen_salt('bf')), now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('first_name', r.fn, 'last_name', r.ln, 'locale', 'tg'),
        '', '', '', '');
      INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
      VALUES (gen_random_uuid(), v_uid, v_uid::text,
        jsonb_build_object('sub', v_uid::text, 'email', r.email, 'email_verified', true),
        'email', now(), now(), now());
    END IF;
    -- profile is created by on_auth_user_created trigger
    INSERT INTO public.user_roles (user_id, role)
    SELECT v_uid, r.role::public.app_role
    WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = v_uid AND role = r.role::public.app_role);
  END LOOP;
END $$;
