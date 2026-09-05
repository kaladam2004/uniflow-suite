DO $$ BEGIN
  CREATE TYPE public.schedule_version_status AS ENUM ('draft','pending_approval','approved','published','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.schedule_versions
  ADD COLUMN IF NOT EXISTS status public.schedule_version_status NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS submitted_by uuid,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejected_by uuid,
  ADD COLUMN IF NOT EXISTS rejected_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

CREATE INDEX IF NOT EXISTS idx_schedule_versions_status ON public.schedule_versions (group_id, semester_id, status);

CREATE OR REPLACE FUNCTION public.guard_schedule_version_status_transition()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF current_setting('app.schedule_version_transition', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'FORBIDDEN: status танҳо тавассути submit/approve/reject/publish тағйир меёбад, на мустақим';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_schedule_version_status ON public.schedule_versions;
CREATE TRIGGER guard_schedule_version_status
BEFORE UPDATE ON public.schedule_versions
FOR EACH ROW EXECUTE FUNCTION public.guard_schedule_version_status_transition();

CREATE OR REPLACE FUNCTION public.create_schedule_version_draft(
  p_group_id uuid, p_semester_id uuid, p_lessons jsonb,
  p_config_id uuid DEFAULT NULL, p_notes text DEFAULT NULL,
  p_shift public.study_shift DEFAULT NULL, p_selected_weekdays public.weekday[] DEFAULT '{}'
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_next_version int;
  v_id uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_group_id IS NULL OR p_semester_id IS NULL OR p_lessons IS NULL OR jsonb_typeof(p_lessons) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT COALESCE(MAX(version_no), 0) + 1 INTO v_next_version
  FROM public.schedule_versions WHERE group_id = p_group_id AND semester_id = p_semester_id;

  INSERT INTO public.schedule_versions (
    group_id, semester_id, config_id, version_no, shift, selected_weekdays,
    generated_by, save_mode, is_active, snapshot, notes, status
  ) VALUES (
    p_group_id, p_semester_id, p_config_id, v_next_version, p_shift, p_selected_weekdays,
    v_user_id, 'draft', false, p_lessons, p_notes, 'draft'
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'version_no', v_next_version);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_schedule_version_draft(uuid, uuid, jsonb, uuid, text, public.study_shift, public.weekday[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_schedule_version_draft(uuid, uuid, jsonb, uuid, text, public.study_shift, public.weekday[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_schedule_version_for_approval(p_version_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'draft' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд draft бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'pending_approval', submitted_by = v_user_id, submitted_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.submit_schedule_version_for_approval(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_schedule_version_for_approval(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_schedule_version(p_version_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд тасдиқ кунанд';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'approved', approved_by = v_user_id, approved_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.approve_schedule_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_schedule_version(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_schedule_version(p_version_id uuid, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд рад кунанд';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'INVALID_INPUT: сабаби рад лозим аст';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'rejected', rejected_by = v_user_id, rejected_at = now(), rejection_reason = p_reason, updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reject_schedule_version(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_schedule_version(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.publish_schedule_version(p_version_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_version public.schedule_versions%ROWTYPE;
  v_lesson jsonb;
  v_inserted int := 0;
  v_updated int := 0;
  v_deleted int := 0;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд нашр кунанд';
  END IF;

  SELECT * INTO v_version FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_version.status <> 'approved' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд тасдиқшуда бошад'; END IF;

  DELETE FROM public.schedule_lessons sl
  WHERE sl.group_id = v_version.group_id AND sl.semester_id = v_version.semester_id
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_version.snapshot) AS l
      WHERE (l->>'weekday')::public.weekday = sl.weekday
        AND (l->>'time_slot_id')::uuid = sl.time_slot_id
        AND COALESCE((l->>'week_type')::public.week_type, 'weekly') = sl.week_type
        AND NULLIF(l->>'subgroup','')::smallint IS NOT DISTINCT FROM sl.subgroup
    );
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  FOR v_lesson IN SELECT * FROM jsonb_array_elements(v_version.snapshot) LOOP
    IF EXISTS (
      SELECT 1 FROM public.schedule_lessons sl
      WHERE sl.group_id = v_version.group_id AND sl.semester_id = v_version.semester_id
        AND sl.weekday = (v_lesson->>'weekday')::public.weekday
        AND sl.time_slot_id = (v_lesson->>'time_slot_id')::uuid
        AND sl.week_type = COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly')
        AND NULLIF(v_lesson->>'subgroup','')::smallint IS NOT DISTINCT FROM sl.subgroup
    ) THEN
      UPDATE public.schedule_lessons SET
        subject_id   = (v_lesson->>'subject_id')::uuid,
        teacher_id   = (v_lesson->>'teacher_id')::uuid,
        classroom_id = NULLIF(v_lesson->>'classroom_id','')::uuid,
        lesson_kind  = COALESCE(v_lesson->>'lesson_kind', 'lecture'),
        notes        = COALESCE(v_lesson->>'notes', ''),
        updated_at   = now()
      WHERE group_id = v_version.group_id AND semester_id = v_version.semester_id
        AND weekday = (v_lesson->>'weekday')::public.weekday
        AND time_slot_id = (v_lesson->>'time_slot_id')::uuid
        AND week_type = COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly')
        AND NULLIF(v_lesson->>'subgroup','')::smallint IS NOT DISTINCT FROM subgroup;
      v_updated := v_updated + 1;
    ELSE
      INSERT INTO public.schedule_lessons (
        group_id, semester_id, weekday, time_slot_id, subject_id, teacher_id,
        classroom_id, lesson_kind, week_type, subgroup, notes
      ) VALUES (
        v_version.group_id, v_version.semester_id,
        (v_lesson->>'weekday')::public.weekday, (v_lesson->>'time_slot_id')::uuid,
        (v_lesson->>'subject_id')::uuid, (v_lesson->>'teacher_id')::uuid,
        NULLIF(v_lesson->>'classroom_id','')::uuid,
        COALESCE(v_lesson->>'lesson_kind', 'lecture'),
        COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly'),
        NULLIF(v_lesson->>'subgroup','')::smallint,
        COALESCE(v_lesson->>'notes', '')
      );
      v_inserted := v_inserted + 1;
    END IF;
  END LOOP;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET is_active = false, updated_at = now()
  WHERE group_id = v_version.group_id AND semester_id = v_version.semester_id
    AND is_active = true AND id <> p_version_id;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'published', is_active = true, updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true, 'inserted', v_inserted, 'updated', v_updated, 'deleted', v_deleted);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.publish_schedule_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_schedule_version(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.set_schedule_version_active(uuid, uuid, uuid);

ALTER TABLE public.scheduling_rules
  ADD COLUMN IF NOT EXISTS exact_room_match_bonus numeric NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS optimizer_initial_temp_factor numeric NOT NULL DEFAULT 0.05,
  ADD COLUMN IF NOT EXISTS optimizer_cooling_rate numeric NOT NULL DEFAULT 0.995;

DO $$ BEGIN
  ALTER TABLE public.scheduling_rules
    ADD CONSTRAINT scheduling_rules_cooling_rate_range CHECK (optimizer_cooling_rate > 0 AND optimizer_cooling_rate < 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;