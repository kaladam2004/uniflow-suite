-- Function/RPC 062: public.review_schedule_change_request
-- Source: migration 104 (20260905180000_schedule_change_requests.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.review_schedule_change_request(
  p_request_id uuid, p_decision text, p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_faculty_id uuid;
  v_status text;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'INVALID_INPUT: decision бояд approved ё rejected бошад';
  END IF;

  SELECT g.faculty_id, cr.status INTO v_faculty_id, v_status
  FROM public.schedule_change_requests cr
  JOIN public.schedule_lessons sl ON sl.id = cr.schedule_lesson_id
  JOIN public.groups g ON g.id = sl.group_id
  WHERE cr.id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending' THEN RAISE EXCEPTION 'INVALID_STATE: дархост аллакай баррасӣ шудааст'; END IF;

  IF NOT (
    public.has_any_role(v_user_id, ARRAY['super_admin', 'rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = v_user_id AND ur.revoked_at IS NULL
        AND ur.role = ANY (ARRAY['vice_dean', 'dean', 'head_of_department', 'academic_council', 'registrar']::app_role[])
        AND ur.faculty_id = v_faculty_id
    )
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: шумо ин факултетро идора намекунед';
  END IF;

  UPDATE public.schedule_change_requests
  SET status = p_decision, reviewed_by = v_user_id, reviewed_at = now(), review_note = p_note
  WHERE id = p_request_id;

  RETURN jsonb_build_object('ok', true, 'status', p_decision);
END;
$$;
