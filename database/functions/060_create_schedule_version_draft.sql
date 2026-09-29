-- Function/RPC 060: public.create_schedule_version_draft
-- Source: migration 102 (20260905160000_phase2_hardening_fixes.sql) — last of 3 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.create_schedule_version_draft(
  p_group_id uuid, p_semester_id uuid, p_lessons jsonb,
  p_config_id uuid DEFAULT NULL, p_notes text DEFAULT NULL,
  p_shift public.study_shift DEFAULT NULL, p_selected_weekdays public.weekday[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_next_version int;
  v_id uuid;
  v_fingerprint text;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_group_id IS NULL OR p_semester_id IS NULL OR p_lessons IS NULL OR jsonb_typeof(p_lessons) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF jsonb_array_length(p_lessons) = 0 THEN
    RAISE EXCEPTION 'INVALID_INPUT: рӯйхати дарсҳо холӣ буда наметавонад';
  END IF;

  SELECT COALESCE(MAX(version_no), 0) + 1 INTO v_next_version
  FROM public.schedule_versions WHERE group_id = p_group_id AND semester_id = p_semester_id;

  -- Fingerprint of the live schedule_lessons this draft was based on, so
  -- publish_schedule_version can detect if a direct edit landed on any of
  -- these rows (by any of the legacy schedule pages) after this snapshot was
  -- taken but before it gets published — see fix #2 below.
  SELECT md5(COALESCE(string_agg(id::text || ':' || extract(epoch FROM updated_at)::text, ',' ORDER BY id), ''))
  INTO v_fingerprint
  FROM public.schedule_lessons WHERE group_id = p_group_id AND semester_id = p_semester_id;

  INSERT INTO public.schedule_versions (
    group_id, semester_id, config_id, version_no, shift, selected_weekdays,
    generated_by, save_mode, is_active, snapshot, notes, status, base_fingerprint
  ) VALUES (
    p_group_id, p_semester_id, p_config_id, v_next_version, p_shift, p_selected_weekdays,
    v_user_id, 'draft', false, p_lessons, p_notes, 'draft', v_fingerprint
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'version_no', v_next_version);
END;
$$;
