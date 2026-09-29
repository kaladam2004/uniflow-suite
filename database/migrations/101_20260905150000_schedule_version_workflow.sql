-- Phase 2 Milestone 5: Draft -> Approval -> Publish workflow.
--
-- Real bug fixed here: lesson_instances.schedule_lesson_id and
-- attendance.lesson_instance_id are both ON DELETE CASCADE, so the existing
-- save_schedule_transaction's "overwrite" mode (DELETE FROM schedule_lessons
-- WHERE group_id/semester_id) silently wipes every attendance record for that
-- group whenever a schedule is regenerated mid-semester. publish_schedule_version
-- below fixes this by UPSERTing by natural key (only touching rows that
-- actually changed) instead of a blanket delete+insert. save_schedule_transaction
-- itself is left as-is (still used by the older single-group/faculty preview
-- flows that don't go through versioning) — this migration does not change it.

CREATE TYPE public.schedule_version_status AS ENUM (
  'draft', 'pending_approval', 'approved', 'published', 'rejected'
);

ALTER TABLE public.schedule_versions
  ADD COLUMN status public.schedule_version_status NOT NULL DEFAULT 'draft',
  ADD COLUMN submitted_by uuid,
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN approved_by uuid,
  ADD COLUMN approved_at timestamptz,
  ADD COLUMN rejected_by uuid,
  ADD COLUMN rejected_at timestamptz,
  ADD COLUMN rejection_reason text;

CREATE INDEX idx_schedule_versions_status ON public.schedule_versions (group_id, semester_id, status);

-- ── Column-level guard: `status` may only change through the RPCs below,
--    never via a direct client UPDATE — even though the existing broad
--    "schedule versions managed by admins and deans" RLS policy still lets
--    vice_dean/dean/etc. UPDATE the row itself (needed for editing notes on
--    a draft), it must NOT be able to self-approve by writing status='approved'
--    directly. Each RPC sets a transaction-local flag before making the change
--    it's actually authorized (by its own role check) to make. ─────────────
CREATE OR REPLACE FUNCTION public.guard_schedule_version_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF current_setting('app.schedule_version_transition', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'FORBIDDEN: status танҳо тавассути submit/approve/reject/publish тағйир меёбад, на мустақим';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_schedule_version_status ON public.schedule_versions;
CREATE TRIGGER guard_schedule_version_status
BEFORE UPDATE ON public.schedule_versions
FOR EACH ROW EXECUTE FUNCTION public.guard_schedule_version_status_transition();

-- ── create_schedule_version_draft: the new "save" for the versioned flow —
--    persists a generated/optimized preview as a draft, WITHOUT touching
--    live schedule_lessons. ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_schedule_version_draft(
  p_group_id uuid, p_semester_id uuid, p_lessons jsonb,
  p_config_id uuid DEFAULT NULL, p_notes text DEFAULT NULL,
  p_shift public.study_shift DEFAULT NULL, p_selected_weekdays public.weekday[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_next_version int;
  v_id uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_group_id IS NULL OR p_semester_id IS NULL OR p_lessons IS NULL OR jsonb_typeof(p_lessons) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  SELECT COALESCE(MAX(version_no), 0) + 1 INTO v_next_version
  FROM public.schedule_versions WHERE group_id = p_group_id AND semester_id = p_semester_id;

  INSERT INTO public.schedule_versions (
    group_id, semester_id, config_id, version_no, shift, selected_weekdays,
    generated_by, save_mode, is_active, snapshot, notes, status
  ) VALUES (
    p_group_id, p_semester_id, p_config_id, v_next_version, p_shift, p_selected_weekdays,
    v_user_id, 'draft', false, p_lessons, p_notes, 'draft'
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'version_no', v_next_version);
END;
$$;
GRANT EXECUTE ON FUNCTION public.create_schedule_version_draft(uuid, uuid, jsonb, uuid, text, public.study_shift, public.weekday[]) TO authenticated;

-- ── submit_schedule_version_for_approval: draft -> pending_approval ──────
CREATE OR REPLACE FUNCTION public.submit_schedule_version_for_approval(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'draft' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд draft бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'pending_approval', submitted_by = v_user_id, submitted_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.submit_schedule_version_for_approval(uuid) TO authenticated;

-- ── approve_schedule_version / reject_schedule_version ───────────────────
-- Approver roles deliberately EXCLUDE vice_dean — vice_dean is the preparer
-- in the normal flow (generates and submits), so allowing self-approval
-- would defeat the point of a separate approval stage.
CREATE OR REPLACE FUNCTION public.approve_schedule_version(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд тасдиқ кунанд';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'approved', approved_by = v_user_id, approved_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.approve_schedule_version(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_schedule_version(p_version_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд рад кунанд';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'INVALID_INPUT: сабаби рад лозим аст';
  END IF;

  SELECT status INTO v_status FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'rejected', rejected_by = v_user_id, rejected_at = now(), rejection_reason = p_reason, updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.reject_schedule_version(uuid, text) TO authenticated;

-- ── publish_schedule_version: approved -> published. UPSERTs schedule_lessons
--    by natural key (group_id, semester_id, weekday, time_slot_id, week_type,
--    subgroup) instead of delete+insert, so unchanged lessons keep their id —
--    this is what stops lesson_instances/attendance from cascading away. ──
CREATE OR REPLACE FUNCTION public.publish_schedule_version(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_version public.schedule_versions%ROWTYPE;
  v_lesson jsonb;
  v_inserted int := 0;
  v_updated int := 0;
  v_deleted int := 0;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд нашр кунанд';
  END IF;

  SELECT * INTO v_version FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_version.status <> 'approved' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд тасдиқшуда бошад'; END IF;

  -- Delete lessons that are live but no longer present in the new snapshot.
  DELETE FROM public.schedule_lessons sl
  WHERE sl.group_id = v_version.group_id AND sl.semester_id = v_version.semester_id
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_version.snapshot) AS l
      WHERE (l->>'weekday')::public.weekday = sl.weekday
        AND (l->>'time_slot_id')::uuid = sl.time_slot_id
        AND COALESCE((l->>'week_type')::public.week_type, 'weekly') = sl.week_type
        AND NULLIF(l->>'subgroup','')::smallint IS NOT DISTINCT FROM sl.subgroup
    );
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  -- Upsert every lesson in the snapshot.
  FOR v_lesson IN SELECT * FROM jsonb_array_elements(v_version.snapshot) LOOP
    IF EXISTS (
      SELECT 1 FROM public.schedule_lessons sl
      WHERE sl.group_id = v_version.group_id AND sl.semester_id = v_version.semester_id
        AND sl.weekday = (v_lesson->>'weekday')::public.weekday
        AND sl.time_slot_id = (v_lesson->>'time_slot_id')::uuid
        AND sl.week_type = COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly')
        AND NULLIF(v_lesson->>'subgroup','')::smallint IS NOT DISTINCT FROM sl.subgroup
    ) THEN
      UPDATE public.schedule_lessons SET
        subject_id   = (v_lesson->>'subject_id')::uuid,
        teacher_id   = (v_lesson->>'teacher_id')::uuid,
        classroom_id = NULLIF(v_lesson->>'classroom_id','')::uuid,
        lesson_kind  = COALESCE(v_lesson->>'lesson_kind', 'lecture'),
        notes        = COALESCE(v_lesson->>'notes', ''),
        updated_at   = now()
      WHERE group_id = v_version.group_id AND semester_id = v_version.semester_id
        AND weekday = (v_lesson->>'weekday')::public.weekday
        AND time_slot_id = (v_lesson->>'time_slot_id')::uuid
        AND week_type = COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly')
        AND NULLIF(v_lesson->>'subgroup','')::smallint IS NOT DISTINCT FROM subgroup;
      v_updated := v_updated + 1;
    ELSE
      INSERT INTO public.schedule_lessons (
        group_id, semester_id, weekday, time_slot_id, subject_id, teacher_id,
        classroom_id, lesson_kind, week_type, subgroup, notes
      ) VALUES (
        v_version.group_id, v_version.semester_id,
        (v_lesson->>'weekday')::public.weekday, (v_lesson->>'time_slot_id')::uuid,
        (v_lesson->>'subject_id')::uuid, (v_lesson->>'teacher_id')::uuid,
        NULLIF(v_lesson->>'classroom_id','')::uuid,
        COALESCE(v_lesson->>'lesson_kind', 'lecture'),
        COALESCE((v_lesson->>'week_type')::public.week_type, 'weekly'),
        NULLIF(v_lesson->>'subgroup','')::smallint,
        COALESCE(v_lesson->>'notes', '')
      );
      v_inserted := v_inserted + 1;
    END IF;
  END LOOP;

  -- Deactivate whatever was previously live for this group+semester, activate this one.
  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET is_active = false, updated_at = now()
  WHERE group_id = v_version.group_id AND semester_id = v_version.semester_id
    AND is_active = true AND id <> p_version_id;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'published', is_active = true, updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true, 'inserted', v_inserted, 'updated', v_updated, 'deleted', v_deleted);
END;
$$;
GRANT EXECUTE ON FUNCTION public.publish_schedule_version(uuid) TO authenticated;

-- set_schedule_version_active (from the original, never-called migration) is
-- superseded by publish_schedule_version above — it only flipped is_active
-- flags and never touched schedule_lessons at all. Drop it to avoid two
-- similarly-named functions with different (and now conflicting) semantics.
DROP FUNCTION IF EXISTS public.set_schedule_version_active(uuid, uuid, uuid);
