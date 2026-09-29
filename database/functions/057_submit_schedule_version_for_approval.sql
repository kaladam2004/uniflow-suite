-- Function/RPC 057: public.submit_schedule_version_for_approval
-- Source: migration 101 (20260905150000_schedule_version_workflow.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.submit_schedule_version_for_approval(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
