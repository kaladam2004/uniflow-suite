-- Function/RPC 039: public.dorm_record_payment
-- Source: migration 043 (20260504151500_dormitory_workflow_hardening.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_record_payment(
  p_allocation_id UUID,
  p_amount        NUMERIC,
  p_currency      TEXT    DEFAULT 'TJS',
  p_payment_date  DATE    DEFAULT CURRENT_DATE,
  p_method        TEXT    DEFAULT NULL,
  p_reference_no  TEXT    DEFAULT NULL,
  p_notes         TEXT    DEFAULT NULL
)
RETURNS public.dorm_payment_logs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_alloc public.dorm_allocations%ROWTYPE;
  v_log   public.dorm_payment_logs%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(),
    ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'payment amount must be positive';
  END IF;

  SELECT * INTO v_alloc FROM public.dorm_allocations WHERE id = p_allocation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'allocation not found'; END IF;
  IF v_alloc.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'cannot record payment for inactive allocation';
  END IF;

  INSERT INTO public.dorm_payment_logs
    (allocation_id, amount, currency, payment_date, method, reference_no, notes, created_by)
  VALUES (
    p_allocation_id,
    p_amount,
    COALESCE(NULLIF(trim(p_currency), ''), 'TJS'),
    COALESCE(p_payment_date, CURRENT_DATE),
    p_method,
    p_reference_no,
    p_notes,
    auth.uid()
  )
  RETURNING * INTO v_log;

  RETURN v_log;
END;
$$;
