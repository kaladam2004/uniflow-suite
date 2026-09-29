-- Schedule change requests — lets a teacher (or head of department, on behalf
-- of their department) ask a schedule manager to move/re-room/cancel a
-- specific lesson, with a real approve/reject workflow and audit trail.
--
-- Deliberately does NOT auto-apply an approved change to schedule_lessons.
-- This session's hardening pass (20260905160000) closed a real parallel-write
-- collision between the legacy direct-write schedule pages and the versioned
-- draft/approval/publish workflow. Having change-request approval ALSO write
-- to schedule_lessons would open a THIRD independent write path into the same
-- table — recreating the exact class of bug that was just fixed. So approval
-- here is a recorded decision only; the schedule manager applies the actual
-- edit afterward through the existing schedule pages, same as any other
-- manual edit.
CREATE TABLE IF NOT EXISTS public.schedule_change_requests (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_lesson_id     uuid NOT NULL REFERENCES public.schedule_lessons(id) ON DELETE CASCADE,
  requested_by           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type           text NOT NULL,
  reason                 text NOT NULL,
  requested_weekday      public.weekday,
  requested_time_slot_id uuid REFERENCES public.time_slots(id) ON DELETE SET NULL,
  requested_classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  status                 text NOT NULL DEFAULT 'pending',
  reviewed_by            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at            timestamptz,
  review_note            text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_type_check
    CHECK (request_type IN ('time', 'room', 'teacher', 'cancel', 'other'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_status_check
    CHECK (status IN ('pending', 'approved', 'rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_reason_not_blank
    CHECK (length(trim(reason)) > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_schedule_change_requests_lesson ON public.schedule_change_requests (schedule_lesson_id);
CREATE INDEX IF NOT EXISTS idx_schedule_change_requests_status ON public.schedule_change_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_schedule_change_requests_requester ON public.schedule_change_requests (requested_by);

CREATE OR REPLACE FUNCTION public.touch_schedule_change_requests_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS touch_schedule_change_requests_updated_at ON public.schedule_change_requests;
CREATE TRIGGER touch_schedule_change_requests_updated_at
BEFORE UPDATE ON public.schedule_change_requests
FOR EACH ROW EXECUTE FUNCTION public.touch_schedule_change_requests_updated_at();

ALTER TABLE public.schedule_change_requests ENABLE ROW LEVEL SECURITY;

-- SELECT: the requester sees their own; schedule managers see every request
-- for their own faculty (resolved via the lesson's group); super_admin/rector
-- see everything.
DROP POLICY IF EXISTS "change requests visible to requester and faculty managers" ON public.schedule_change_requests;
CREATE POLICY "change requests visible to requester and faculty managers"
ON public.schedule_change_requests FOR SELECT TO authenticated
USING (
  requested_by = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'rector']::app_role[])
  OR EXISTS (
    SELECT 1
    FROM public.schedule_lessons sl
    JOIN public.groups g ON g.id = sl.group_id
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      AND ur.role = ANY (ARRAY['vice_dean', 'dean', 'head_of_department', 'academic_council', 'registrar']::app_role[])
      AND ur.faculty_id = g.faculty_id
    WHERE sl.id = schedule_change_requests.schedule_lesson_id
  )
);

-- INSERT: a teacher may request a change only on their own lesson; a schedule
-- manager may submit on behalf of anyone (e.g. relaying a verbal request).
DROP POLICY IF EXISTS "change requests submitted by the lesson's teacher or a manager" ON public.schedule_change_requests;
CREATE POLICY "change requests submitted by the lesson's teacher or a manager"
ON public.schedule_change_requests FOR INSERT TO authenticated
WITH CHECK (
  requested_by = auth.uid()
  AND (
    EXISTS (SELECT 1 FROM public.schedule_lessons sl WHERE sl.id = schedule_lesson_id AND sl.teacher_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'vice_dean', 'dean', 'head_of_department', 'academic_council', 'registrar']::app_role[])
  )
);

-- DELETE: a requester may withdraw their own request while it's still pending.
DROP POLICY IF EXISTS "requester withdraws own pending change request" ON public.schedule_change_requests;
CREATE POLICY "requester withdraws own pending change request"
ON public.schedule_change_requests FOR DELETE TO authenticated
USING (requested_by = auth.uid() AND status = 'pending');

-- No direct UPDATE policy for anyone — review/approve/reject only through
-- review_schedule_change_request() below, so status transitions stay
-- role-checked and audited in one place (same pattern as
-- guard_schedule_version_status_transition for the draft/approval workflow).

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
GRANT EXECUTE ON FUNCTION public.review_schedule_change_request(uuid, text, text) TO authenticated;
