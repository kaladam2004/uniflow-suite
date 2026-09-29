-- Function/RPC 066: public.dorm_check_in
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_check_in(p_allocation_id uuid)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_alloc public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  UPDATE public.dorm_allocations SET checked_in_at = COALESCE(checked_in_at, now()), updated_at = now()
  WHERE id = p_allocation_id AND is_active RETURNING * INTO v_alloc;
  IF NOT FOUND THEN RAISE EXCEPTION 'active allocation not found'; END IF;
  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Воридшавӣ ба хобгоҳ қайд шуд', '', 'success', '/student/dormitory');
  RETURN v_alloc;
END; $$;
