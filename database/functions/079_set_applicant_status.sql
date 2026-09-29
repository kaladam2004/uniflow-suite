-- Function/RPC 079: public.set_applicant_status
-- Source: migration 118 (20260907120000_admissions_workflow.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.set_applicant_status(
  p_applicant_id        UUID,
  p_status              TEXT,
  p_reason              TEXT DEFAULT NULL,
  p_assigned_group_id   UUID DEFAULT NULL,
  p_assigned_department_id UUID DEFAULT NULL,
  p_converted_student_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id      UUID;
  v_applicant    RECORD;
  v_allowed      BOOLEAN := FALSE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Тасдиқ лозим аст';
  END IF;

  IF p_status NOT IN ('pending','under_review','accepted','rejected','enrolled') THEN
    RAISE EXCEPTION 'INVALID_STATUS: % — ҳолати нодуруст', p_status;
  END IF;

  SELECT * INTO v_applicant FROM public.applicants WHERE id = p_applicant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Довталаб ёфт нашуд';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = v_user_id
      AND ur.revoked_at IS NULL
      AND (
        ur.role IN ('super_admin','rector','registrar')
        OR (ur.role IN ('dean','vice_dean') AND ur.faculty_id = v_applicant.desired_faculty_id)
      )
  ) INTO v_allowed;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'FORBIDDEN: Ба ин амал иҷозат нест';
  END IF;

  IF p_status = 'enrolled' THEN
    IF v_applicant.status != 'accepted' THEN
      RAISE EXCEPTION 'INVALID_TRANSITION: Танҳо довталаби қабулшуда сабт мешавад';
    END IF;
    IF p_converted_student_id IS NULL THEN
      RAISE EXCEPTION 'MISSING_STUDENT: converted_student_id лозим аст';
    END IF;
  END IF;

  UPDATE public.applicants SET
    status              = p_status,
    reviewed_by         = v_user_id,
    reviewed_at         = now(),
    decision_reason     = COALESCE(p_reason, decision_reason),
    assigned_group_id   = COALESCE(p_assigned_group_id, assigned_group_id),
    assigned_department_id = COALESCE(p_assigned_department_id, assigned_department_id),
    converted_student_id = COALESCE(p_converted_student_id, converted_student_id),
    updated_at          = now()
  WHERE id = p_applicant_id;

  RETURN jsonb_build_object('ok', true, 'status', p_status);
END;
$$;
