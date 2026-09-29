-- Function/RPC 069: public.dorm_review_application
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_review_application(
  p_application_id uuid, p_new_status dorm_app_status, p_review_notes text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_app public.dorm_applications%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND OR v_app.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'application not found'; END IF;
  IF v_app.status = 'allocated' THEN RAISE EXCEPTION 'application already allocated'; END IF;
  IF p_new_status NOT IN ('under_review','approved','rejected','waitlisted') THEN
    RAISE EXCEPTION 'invalid target status';
  END IF;

  UPDATE public.dorm_applications
  SET status = p_new_status, reviewed_by = auth.uid(), reviewed_at = now(),
      review_notes = COALESCE(p_review_notes, review_notes),
      rejection_reason = CASE WHEN p_new_status = 'rejected' THEN COALESCE(p_review_notes, rejection_reason) ELSE rejection_reason END,
      updated_at = now()
  WHERE id = p_application_id RETURNING * INTO v_app;

  PERFORM public.dorm_notify_student(v_app.student_id,
    CASE p_new_status
      WHEN 'approved' THEN 'Дархости хобгоҳ тасдиқ шуд'
      WHEN 'rejected' THEN 'Дархости хобгоҳ рад шуд'
      WHEN 'waitlisted' THEN 'Дархост ба рӯйхати интизорӣ гузошта шуд'
      ELSE 'Дархости хобгоҳ дар баррасӣ аст' END,
    COALESCE(p_review_notes, ''),
    CASE WHEN p_new_status = 'rejected' THEN 'error' WHEN p_new_status = 'approved' THEN 'success' ELSE 'info' END,
    '/student/dormitory');
  RETURN v_app;
END; $$;
