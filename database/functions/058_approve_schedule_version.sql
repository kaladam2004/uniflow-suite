-- Function/RPC 058: public.approve_schedule_version
-- Source: migration 102 (20260905160000_phase2_hardening_fixes.sql) — last of 3 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.approve_schedule_version(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
  v_submitted_by uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд тасдиқ кунанд';
  END IF;

  SELECT status, submitted_by INTO v_status, v_submitted_by FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;
  IF v_submitted_by IS NOT NULL AND v_submitted_by = v_user_id THEN
    RAISE EXCEPTION 'FORBIDDEN: наметавонед версияи пешниҳодкардаи худро худ тасдиқ кунед';
  END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'approved', approved_by = v_user_id, approved_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
