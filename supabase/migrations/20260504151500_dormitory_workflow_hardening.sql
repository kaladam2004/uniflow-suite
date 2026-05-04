-- ============================================================
-- Dormitory production hardening
-- 1) Schema fixes: is_active, updated_at, partial unique index
-- 2) Patch dorm_payment_logs for new columns
-- 3) Atomic RPCs: review, allocate, evict, record payment
-- ============================================================

-- ── dormitories: add is_active ────────────────────────────────
ALTER TABLE public.dormitories ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- ── dorm_beds: add updated_at + trigger ──────────────────────
ALTER TABLE public.dorm_beds ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_dorm_beds_uat ON public.dorm_beds;
CREATE TRIGGER trg_dorm_beds_uat
BEFORE UPDATE ON public.dorm_beds
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── dorm_allocations: add updated_at + trigger ───────────────
ALTER TABLE public.dorm_allocations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_dorm_alloc_uat ON public.dorm_allocations;
CREATE TRIGGER trg_dorm_alloc_uat
BEFORE UPDATE ON public.dorm_allocations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── dorm_allocations: fix UNIQUE(bed_id, is_active) ──────────
-- The old constraint allows only 1 inactive allocation per bed, which is wrong.
-- Replace with a partial unique index: only one ACTIVE allocation per bed.
ALTER TABLE public.dorm_allocations DROP CONSTRAINT IF EXISTS dorm_allocations_bed_id_is_active_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_dorm_alloc_active_bed
  ON public.dorm_allocations(bed_id)
  WHERE is_active = true;

-- ── dorm_payment_logs: canonical table ───────────────────────
-- CREATE TABLE IF NOT EXISTS is safe even when it already exists from the
-- part2 migration.  We follow up with ADD COLUMN IF NOT EXISTS to patch
-- the old schema so both old and new databases end up with the same shape.

CREATE TABLE IF NOT EXISTS public.dorm_payment_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES public.dorm_allocations(id) ON DELETE CASCADE,
  amount        NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency      TEXT NOT NULL DEFAULT 'TJS',
  payment_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  method        TEXT,
  reference_no  TEXT,
  notes         TEXT,
  created_by    UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Patch old schema columns that may not exist
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS currency     TEXT NOT NULL DEFAULT 'TJS';
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS reference_no TEXT;
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS notes        TEXT;
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS created_by   UUID;
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ NOT NULL DEFAULT now();

-- If old table used paid_at instead of payment_date, backfill + add column
ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS payment_date DATE;
DO $$
BEGIN
  -- copy paid_at → payment_date where old column exists
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name   = 'dorm_payment_logs'
      AND column_name  = 'paid_at'
  ) THEN
    UPDATE public.dorm_payment_logs SET payment_date = paid_at WHERE payment_date IS NULL;
  END IF;
  -- fill any remaining NULLs
  UPDATE public.dorm_payment_logs SET payment_date = CURRENT_DATE WHERE payment_date IS NULL;
END $$;
ALTER TABLE public.dorm_payment_logs ALTER COLUMN payment_date SET NOT NULL;
ALTER TABLE public.dorm_payment_logs ALTER COLUMN payment_date SET DEFAULT CURRENT_DATE;

CREATE INDEX IF NOT EXISTS idx_dorm_payment_logs_allocation  ON public.dorm_payment_logs(allocation_id);
CREATE INDEX IF NOT EXISTS idx_dorm_payment_logs_payment_date ON public.dorm_payment_logs(payment_date DESC);

ALTER TABLE public.dorm_payment_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dpl_select ON public.dorm_payment_logs;
CREATE POLICY dpl_select ON public.dorm_payment_logs
FOR SELECT TO authenticated
USING (
  has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager','dean',
                                  'vice_dean','registrar']::app_role[])
  OR EXISTS (
    SELECT 1
    FROM public.dorm_allocations da
    WHERE da.id = dorm_payment_logs.allocation_id
      AND public.user_can_view_student(da.student_id)
  )
);

DROP POLICY IF EXISTS dpl_modify ON public.dorm_payment_logs;
CREATE POLICY dpl_modify ON public.dorm_payment_logs
FOR ALL TO authenticated
USING (
  has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[])
)
WITH CHECK (
  has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[])
);

DROP TRIGGER IF EXISTS trg_dorm_payment_logs_uat ON public.dorm_payment_logs;
CREATE TRIGGER trg_dorm_payment_logs_uat
BEFORE UPDATE ON public.dorm_payment_logs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── RPC: dorm_review_application ─────────────────────────────
CREATE OR REPLACE FUNCTION public.dorm_review_application(
  p_application_id UUID,
  p_new_status     public.dorm_app_status,
  p_review_notes   TEXT DEFAULT NULL
)
RETURNS public.dorm_applications
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_app public.dorm_applications%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(),
    ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_new_status NOT IN ('under_review','approved','rejected','waitlisted') THEN
    RAISE EXCEPTION 'invalid status transition: %', p_new_status;
  END IF;

  SELECT * INTO v_app FROM public.dorm_applications
  WHERE id = p_application_id FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'application not found'; END IF;
  IF v_app.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'application deleted'; END IF;

  UPDATE public.dorm_applications
  SET
    status       = p_new_status,
    review_notes = COALESCE(p_review_notes, review_notes),
    reviewed_by  = auth.uid(),
    reviewed_at  = now(),
    updated_at   = now()
  WHERE id = p_application_id
  RETURNING * INTO v_app;

  RETURN v_app;
END;
$$;

-- ── RPC: dorm_allocate_from_waitlist ─────────────────────────
CREATE OR REPLACE FUNCTION public.dorm_allocate_from_waitlist(
  p_application_id UUID,
  p_bed_id         UUID,
  p_review_notes   TEXT DEFAULT NULL
)
RETURNS public.dorm_allocations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_app            public.dorm_applications%ROWTYPE;
  v_bed            public.dorm_beds%ROWTYPE;
  v_existing_alloc UUID;
  v_alloc          public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(),
    ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  SELECT * INTO v_app FROM public.dorm_applications
  WHERE id = p_application_id FOR UPDATE;

  IF NOT FOUND OR v_app.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'application not found';
  END IF;

  IF v_app.status NOT IN ('approved','waitlisted') THEN
    RAISE EXCEPTION 'application not allocatable (status=%)' , v_app.status;
  END IF;

  SELECT id INTO v_existing_alloc
  FROM public.dorm_allocations
  WHERE student_id = v_app.student_id AND is_active = true
  LIMIT 1;

  IF v_existing_alloc IS NOT NULL THEN
    RAISE EXCEPTION 'student already has an active allocation';
  END IF;

  SELECT * INTO v_bed FROM public.dorm_beds WHERE id = p_bed_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'bed not found'; END IF;
  IF v_bed.status <> 'free' THEN RAISE EXCEPTION 'bed is not free'; END IF;

  UPDATE public.dorm_beds
  SET status = 'occupied', updated_at = now()
  WHERE id = p_bed_id;

  UPDATE public.dorm_applications
  SET
    status       = 'allocated',
    reviewed_by  = auth.uid(),
    reviewed_at  = now(),
    review_notes = COALESCE(p_review_notes, review_notes),
    updated_at   = now()
  WHERE id = p_application_id;

  INSERT INTO public.dorm_allocations
    (application_id, student_id, bed_id, start_date, is_active, created_at, updated_at)
  VALUES
    (p_application_id, v_app.student_id, p_bed_id, CURRENT_DATE, true, now(), now())
  RETURNING * INTO v_alloc;

  RETURN v_alloc;
END;
$$;

-- ── RPC: dorm_evict_resident ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.dorm_evict_resident(
  p_allocation_id UUID,
  p_notes         TEXT DEFAULT NULL
)
RETURNS public.dorm_allocations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_alloc public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(),
    ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  SELECT * INTO v_alloc FROM public.dorm_allocations
  WHERE id = p_allocation_id FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'allocation not found'; END IF;
  IF v_alloc.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'allocation already inactive';
  END IF;

  UPDATE public.dorm_allocations
  SET
    is_active  = false,
    end_date   = CURRENT_DATE,
    notes      = COALESCE(p_notes, notes),
    updated_at = now()
  WHERE id = p_allocation_id
  RETURNING * INTO v_alloc;

  UPDATE public.dorm_beds
  SET status = 'free', updated_at = now()
  WHERE id = v_alloc.bed_id;

  RETURN v_alloc;
END;
$$;

-- ── RPC: dorm_record_payment ──────────────────────────────────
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
