-- Dormitory gender-policy enforcement (inspired by a working reference system's
-- "gender must match room policy" rule for bed assignment).
--
-- dorm_rooms already has a `gender` column ('male'/'female'/'any') from an
-- earlier migration, but it was never surfaced in the UI and nothing checked
-- it — students of any gender could be allocated to any room. There was also
-- no way to know a student's gender at all: students had no gender column.
--
-- This migration:
-- 1) Adds students.gender (nullable — no backfill for existing rows, so the
--    allocation check below fails OPEN when either side's gender is unknown,
--    rather than blocking the whole existing workflow).
-- 2) Defensively re-asserts dorm_rooms.gender exists (ADD COLUMN IF NOT
--    EXISTS is a safe no-op if it's already there from the earlier
--    migration — see the duplicate CREATE TABLE IF NOT EXISTS drift between
--    20260420000002_part2_library_dorm_tests_archive.sql and
--    20260420122129_ad63b663-4083-4695-896e-982f56320e05.sql).
-- 3) Updates dorm_allocate_from_waitlist to reject an allocation when the
--    student's gender is known, the room's gender policy is not 'any', and
--    they don't match.

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('male','female'));

ALTER TABLE public.dorm_rooms ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'any' CHECK (gender IN ('male','female','any'));

-- The "duplicate CREATE TABLE IF NOT EXISTS" noted above also duplicated RLS
-- policies under different names: "drm_select"/"drm_modify" (from the
-- migration that turned out to be the no-op) is a plain `USING (true)`
-- SELECT, which — being permissive and OR'd with "dr_select" — silently lets
-- every authenticated user see soft-deleted rooms too, bypassing the
-- deleted_at filter "dr_select" enforces. Drop the redundant/looser ones.
DROP POLICY IF EXISTS "drm_select" ON public.dorm_rooms;
DROP POLICY IF EXISTS "drm_modify" ON public.dorm_rooms;

CREATE OR REPLACE FUNCTION public.dorm_allocate_from_waitlist(
  p_application_id UUID,
  p_bed_id         UUID,
  p_review_notes   TEXT DEFAULT NULL
)
RETURNS public.dorm_allocations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_app             public.dorm_applications%ROWTYPE;
  v_bed             public.dorm_beds%ROWTYPE;
  v_existing_alloc  UUID;
  v_alloc           public.dorm_allocations%ROWTYPE;
  v_student_gender  TEXT;
  v_room_gender     TEXT;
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

  SELECT gender INTO v_student_gender FROM public.students WHERE id = v_app.student_id;
  SELECT gender INTO v_room_gender FROM public.dorm_rooms WHERE id = v_bed.room_id;
  IF v_room_gender IS NOT NULL AND v_room_gender <> 'any'
     AND v_student_gender IS NOT NULL AND v_student_gender <> v_room_gender THEN
    RAISE EXCEPTION 'gender mismatch: room accepts % only', v_room_gender;
  END IF;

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
