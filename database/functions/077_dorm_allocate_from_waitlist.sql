-- Function/RPC 077: public.dorm_allocate_from_waitlist
-- Source: migration 115 (20260907071234_a771579b-0317-40b8-8e12-dd85cde1adc9.sql) — last of 4 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_allocate_from_waitlist(p_application_id uuid, p_bed_id uuid, p_review_notes text DEFAULT NULL::text)
 RETURNS dorm_allocations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_app public.dorm_applications%ROWTYPE; v_bed public.dorm_beds%ROWTYPE;
  v_alloc public.dorm_allocations%ROWTYPE;
  v_student_gender text; v_room_gender text; v_dorm_gender text;
  v_room text; v_dorm text; v_cap int; v_occupied int;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND OR v_app.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'application not found'; END IF;
  IF v_app.status NOT IN ('submitted','under_review','approved','waitlisted') THEN
    RAISE EXCEPTION 'application not allocatable (status=%)', v_app.status;
  END IF;
  IF EXISTS (SELECT 1 FROM public.dorm_allocations WHERE student_id = v_app.student_id AND is_active) THEN
    RAISE EXCEPTION 'student already has an active allocation';
  END IF;

  SELECT * INTO v_bed FROM public.dorm_beds WHERE id = p_bed_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'bed not found'; END IF;
  IF v_bed.status <> 'free' THEN RAISE EXCEPTION 'bed is not free'; END IF;

  SELECT s.gender INTO v_student_gender FROM public.students s WHERE s.id = v_app.student_id;
  SELECT r.gender, r.room_number, r.capacity, d.gender, d.name
    INTO v_room_gender, v_room, v_cap, v_dorm_gender, v_dorm
  FROM public.dorm_rooms r JOIN public.dormitories d ON d.id = r.dormitory_id
  WHERE r.id = v_bed.room_id;

  IF v_room_gender IS NOT NULL AND v_room_gender <> 'any' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_room_gender THEN
    RAISE EXCEPTION 'gender mismatch: room accepts % only', v_room_gender;
  END IF;
  IF v_dorm_gender IS NOT NULL AND v_dorm_gender <> 'mixed' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_dorm_gender THEN
    RAISE EXCEPTION 'gender mismatch: dormitory accepts % only', v_dorm_gender;
  END IF;

  SELECT count(*) INTO v_occupied FROM public.dorm_allocations a
  JOIN public.dorm_beds b ON b.id = a.bed_id
  WHERE b.room_id = v_bed.room_id AND a.is_active;
  IF v_occupied >= v_cap THEN RAISE EXCEPTION 'room capacity exceeded'; END IF;

  IF v_app.status IN ('submitted','under_review') THEN
    UPDATE public.dorm_applications
    SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
    WHERE id = p_application_id;
  END IF;

  UPDATE public.dorm_beds SET status = 'occupied', updated_at = now() WHERE id = p_bed_id;
  UPDATE public.dorm_applications
  SET status = 'allocated', reviewed_by = auth.uid(), reviewed_at = now(),
      review_notes = COALESCE(p_review_notes, review_notes), updated_at = now()
  WHERE id = p_application_id;

  INSERT INTO public.dorm_allocations(application_id, student_id, bed_id, start_date, is_active)
  VALUES (p_application_id, v_app.student_id, p_bed_id, CURRENT_DATE, true)
  RETURNING * INTO v_alloc;

  PERFORM public.dorm_notify_student(v_app.student_id, 'Ба шумо ҷой дар хобгоҳ дода шуд',
    v_dorm || ', ҳуҷраи ' || v_room || ', кати ' || v_bed.bed_number, 'success', '/student/dormitory');
  RETURN v_alloc;
END; $function$;
