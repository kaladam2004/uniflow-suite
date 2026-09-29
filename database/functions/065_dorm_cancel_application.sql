-- Function/RPC 065: public.dorm_cancel_application
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_cancel_application(p_application_id uuid, p_reason text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_app public.dorm_applications%ROWTYPE; v_owner uuid;
BEGIN
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application not found'; END IF;
  SELECT user_id INTO v_owner FROM public.students WHERE id = v_app.student_id;

  IF v_owner IS DISTINCT FROM auth.uid()
     AND NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  IF v_app.status = 'allocated' THEN RAISE EXCEPTION 'allocated application cannot be cancelled'; END IF;

  UPDATE public.dorm_applications
  SET cancelled_at = now(), cancelled_by = auth.uid(), status = 'rejected',
      rejection_reason = COALESCE(p_reason, 'Бекор карда шуд'), updated_at = now()
  WHERE id = p_application_id RETURNING * INTO v_app;

  PERFORM public.dorm_notify_student(v_app.student_id, 'Дархости хобгоҳ бекор карда шуд',
    COALESCE(p_reason,'Дархост бекор карда шуд'), 'warning', '/student/dormitory');
  RETURN v_app;
END; $$;
