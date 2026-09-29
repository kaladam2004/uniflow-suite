-- Function/RPC 067: public.dorm_evict_resident
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_evict_resident(p_allocation_id uuid, p_notes text DEFAULT NULL)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_alloc public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_alloc FROM public.dorm_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'allocation not found'; END IF;
  IF v_alloc.is_active IS DISTINCT FROM true THEN RAISE EXCEPTION 'allocation already inactive'; END IF;

  UPDATE public.dorm_allocations
  SET is_active = false, end_date = CURRENT_DATE, checked_out_at = now(),
      end_reason = COALESCE(p_notes, 'checkout'), notes = COALESCE(p_notes, notes), updated_at = now()
  WHERE id = p_allocation_id RETURNING * INTO v_alloc;

  UPDATE public.dorm_beds SET status = 'free', updated_at = now() WHERE id = v_alloc.bed_id;

  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Хориҷшавӣ аз хобгоҳ',
    COALESCE(p_notes,''), 'warning', '/student/dormitory');
  RETURN v_alloc;
END; $$;
