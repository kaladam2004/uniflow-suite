-- Function/RPC 056: public.reject_schedule_version
-- Source: migration 101 (20260905150000_schedule_version_workflow.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.reject_schedule_version(p_version_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
