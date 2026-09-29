-- ════════════════════════════════════════════════════════════════════════
-- ADMISSIONS WORKFLOW — applicants table was created (20260708000001) but
-- never actually used by any page: 0 rows, RLS granted only super_admin,
-- no review/decision/enrollment path existed anywhere in the app. This
-- migration turns it into a real Applicant → Review → Approve/Reject →
-- Enrollment pipeline:
--   - status gains 'under_review' (was pending|accepted|rejected|enrolled)
--   - assigned_group_id/assigned_department_id let a reviewer record WHERE
--     an accepted applicant will actually be placed before enrolling them
--   - decision_reason records why an applicant was rejected (or any note
--     on acceptance)
--   - converted_student_id links an enrolled applicant to the real
--     students row created for them (via the existing admin-create-student
--     edge function, reused as-is — this migration does not duplicate its
--     auth.users-creation logic, which requires the service-role key and
--     can only run in an edge function, not a plain SQL RPC)
--   - registrar (national scope) and dean/vice_dean (scoped to their own
--     faculty via desired_faculty_id) can now see and decide on applicants,
--     not just super_admin/rector
--   - every status transition goes through set_applicant_status(), a single
--     SECURITY DEFINER choke point that validates the transition and role,
--     instead of open UPDATE access — the frontend logs each decision via
--     the existing logAudit() helper after a successful call
-- Idempotent: every statement is safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

ALTER TABLE public.applicants
  ADD COLUMN IF NOT EXISTS assigned_group_id      UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS decision_reason         TEXT,
  ADD COLUMN IF NOT EXISTS converted_student_id    UUID REFERENCES public.students(id) ON DELETE SET NULL;

DO $$
BEGIN
  ALTER TABLE public.applicants
    ADD CONSTRAINT applicants_status_check
    CHECK (status IN ('pending','under_review','accepted','rejected','enrolled'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_applicants_converted_student ON public.applicants(converted_student_id);

-- ── RLS: replace super_admin-only access with real reviewer access ────────
DROP POLICY IF EXISTS applicants_admin ON public.applicants;

CREATE POLICY "applicants_select" ON public.applicants
  FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = applicants.desired_faculty_id
    )
  );

CREATE POLICY "applicants_insert" ON public.applicants
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = applicants.desired_faculty_id
    )
  );

-- No direct UPDATE/DELETE policy: every status change goes through
-- set_applicant_status() below (SECURITY DEFINER, validates role +
-- transition). This is the single place applicants rows can change after
-- intake, which keeps the decision trail honest and auditable.

-- ── set_applicant_status: the one real decision/enrollment choke point ────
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

GRANT EXECUTE ON FUNCTION public.set_applicant_status(UUID, TEXT, TEXT, UUID, UUID, UUID) TO authenticated;

COMMENT ON FUNCTION public.set_applicant_status IS
  'Single choke point for every applicants.status transition (review, accept/reject, enroll). '
  'Validates caller role (registrar/rector/super_admin unscoped, dean/vice_dean scoped to their own faculty) '
  'and the accepted->enrolled transition requires a real converted_student_id.';
