-- Function/RPC 071: public.dorm_transfer_resident
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_transfer_resident(p_allocation_id uuid, p_new_bed_id uuid, p_notes text DEFAULT NULL)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_alloc public.dorm_allocations%ROWTYPE; v_bed public.dorm_beds%ROWTYPE;
  v_student_gender text; v_room_gender text; v_room text; v_dorm text; v_old_bed uuid;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_alloc FROM public.dorm_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND OR NOT v_alloc.is_active THEN RAISE EXCEPTION 'active allocation not found'; END IF;
  IF v_alloc.bed_id = p_new_bed_id THEN RAISE EXCEPTION 'same bed'; END IF;

  SELECT * INTO v_bed FROM public.dorm_beds WHERE id = p_new_bed_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'bed not found'; END IF;
  IF v_bed.status <> 'free' THEN RAISE EXCEPTION 'bed is not free'; END IF;

  SELECT s.gender INTO v_student_gender FROM public.students s WHERE s.id = v_alloc.student_id;
  SELECT r.gender, r.room_number, d.name INTO v_room_gender, v_room, v_dorm
  FROM public.dorm_rooms r JOIN public.dormitories d ON d.id = r.dormitory_id WHERE r.id = v_bed.room_id;
  IF v_room_gender IS NOT NULL AND v_room_gender <> 'any' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_room_gender THEN
    RAISE EXCEPTION 'gender mismatch: room accepts % only', v_room_gender;
  END IF;

  v_old_bed := v_alloc.bed_id;
  UPDATE public.dorm_beds SET status = 'free', updated_at = now() WHERE id = v_old_bed;
  UPDATE public.dorm_beds SET status = 'occupied', updated_at = now() WHERE id = p_new_bed_id;
  UPDATE public.dorm_allocations
  SET bed_id = p_new_bed_id, previous_bed_id = v_old_bed,
      notes = COALESCE(p_notes, notes), updated_at = now()
  WHERE id = p_allocation_id RETURNING * INTO v_alloc;

  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Шумо ба ҷои дигар интиқол дода шудед',
    v_dorm || ', ҳуҷраи ' || v_room || ', кати ' || v_bed.bed_number, 'info', '/student/dormitory');
  RETURN v_alloc;
END; $$;
