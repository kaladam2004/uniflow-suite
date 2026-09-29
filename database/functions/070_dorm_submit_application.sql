-- Function/RPC 070: public.dorm_submit_application
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_submit_application(
  p_reason text, p_preferred_room_type smallint DEFAULT NULL, p_phone text DEFAULT NULL,
  p_desired_start_date date DEFAULT NULL, p_documents jsonb DEFAULT '[]'::jsonb, p_extra_notes text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_student_id uuid; v_year uuid; v_app public.dorm_applications%ROWTYPE;
BEGIN
  SELECT id INTO v_student_id FROM public.students WHERE user_id = auth.uid();
  IF v_student_id IS NULL THEN RAISE EXCEPTION 'student profile not found'; END IF;

  IF EXISTS (SELECT 1 FROM public.dorm_applications
             WHERE student_id = v_student_id AND deleted_at IS NULL AND cancelled_at IS NULL
               AND status IN ('submitted','under_review','approved','waitlisted','allocated')) THEN
    RAISE EXCEPTION 'active application already exists';
  END IF;

  SELECT id INTO v_year FROM public.academic_years WHERE is_current = true LIMIT 1;

  INSERT INTO public.dorm_applications(student_id, academic_year_id, reason, preferred_room_type,
    phone, desired_start_date, documents, extra_notes, status, data_source)
  VALUES (v_student_id, v_year, p_reason, p_preferred_room_type, p_phone, p_desired_start_date,
    COALESCE(p_documents,'[]'::jsonb), p_extra_notes, 'submitted', 'app')
  RETURNING * INTO v_app;
  RETURN v_app;
END; $$;
