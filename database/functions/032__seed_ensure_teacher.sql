-- Function/RPC 032: public._seed_ensure_teacher
-- Source: migration 020 (20260423000002_complete_teacher_seed.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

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
