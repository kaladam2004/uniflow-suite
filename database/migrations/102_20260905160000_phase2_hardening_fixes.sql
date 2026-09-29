-- Phase 2 hardening pass — fixes found by a dedicated code-level audit of the
-- 3 Phase-2 migrations after they were written (see WORKING.md for the full
-- audit trail). All statements below are safe to run whether or not the 3
-- original migrations have already been applied (CREATE OR REPLACE / DROP IF
-- EXISTS / ADD COLUMN IF NOT EXISTS throughout).

-- ── 1. Reject an empty lesson list at draft-creation, and defensively at
--       publish time too — publishing a version whose snapshot is `[]` would
--       otherwise delete every live lesson for that group+semester (the
--       DELETE ... WHERE NOT EXISTS (... jsonb_array_elements('[]')) matches
--       every row when the array is empty), reintroducing the exact
--       attendance-cascade risk this workflow was built to eliminate. ──────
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
  v_fingerprint text;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','dean','head_of_department','academic_council','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_group_id IS NULL OR p_semester_id IS NULL OR p_lessons IS NULL OR jsonb_typeof(p_lessons) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;
  IF jsonb_array_length(p_lessons) = 0 THEN
    RAISE EXCEPTION 'INVALID_INPUT: рӯйхати дарсҳо холӣ буда наметавонад';
  END IF;

  SELECT COALESCE(MAX(version_no), 0) + 1 INTO v_next_version
  FROM public.schedule_versions WHERE group_id = p_group_id AND semester_id = p_semester_id;

  -- Fingerprint of the live schedule_lessons this draft was based on, so
  -- publish_schedule_version can detect if a direct edit landed on any of
  -- these rows (by any of the legacy schedule pages) after this snapshot was
  -- taken but before it gets published — see fix #2 below.
  SELECT md5(COALESCE(string_agg(id::text || ':' || extract(epoch FROM updated_at)::text, ',' ORDER BY id), ''))
  INTO v_fingerprint
  FROM public.schedule_lessons WHERE group_id = p_group_id AND semester_id = p_semester_id;

  INSERT INTO public.schedule_versions (
    group_id, semester_id, config_id, version_no, shift, selected_weekdays,
    generated_by, save_mode, is_active, snapshot, notes, status, base_fingerprint
  ) VALUES (
    p_group_id, p_semester_id, p_config_id, v_next_version, p_shift, p_selected_weekdays,
    v_user_id, 'draft', false, p_lessons, p_notes, 'draft', v_fingerprint
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'version_no', v_next_version);
END;
$$;
GRANT EXECUTE ON FUNCTION public.create_schedule_version_draft(uuid, uuid, jsonb, uuid, text, public.study_shift, public.weekday[]) TO authenticated;

-- ── 2. Stale-version detection at publish time (fixes the confirmed TOCTOU:
--       a direct edit via SchedulePage.tsx/DeanSchedulePage.tsx/
--       HodSchedulePage.tsx landing on a lesson AFTER a draft's snapshot was
--       captured but BEFORE it's published used to be silently reverted by
--       publish's UPSERT). `base_fingerprint` (added above) is compared
--       against the live table's current fingerprint; a mismatch aborts the
--       publish with a clear error instead of clobbering data. NULL
--       base_fingerprint (rows from before this fix) skips the check. ─────
ALTER TABLE public.schedule_versions ADD COLUMN IF NOT EXISTS base_fingerprint text;

-- ── 3. Lock a version's content once it leaves 'draft' — closes the RLS
--       TOCTOU where a vice_dean could UPDATE snapshot/notes on a
--       pending_approval/approved version (the broad pre-existing "managed by
--       admins and deans" policy allows the UPDATE at the row level; the old
--       trigger only guarded the `status` column). Now ANY column change on a
--       non-draft row requires the same transaction-local flag the RPCs set,
--       so once submitted, a version's content is exactly what gets
--       approved/published — no silent post-submission edits. ────────────
CREATE OR REPLACE FUNCTION public.guard_schedule_version_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('app.schedule_version_transition', true) = 'true' THEN
    RETURN NEW;
  END IF;
  IF OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'FORBIDDEN: пас аз пешниҳод, версия дигар бо UPDATE-и мустақим тағйирнопазир аст';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'FORBIDDEN: status танҳо тавассути submit/approve/reject/publish тағйир меёбад, на мустақим';
  END IF;
  RETURN NEW;
END;
$$;
-- (trigger itself already exists from the previous migration and does not need recreating)

-- ── 4. Close the dean self-approval loophole: a dean who submitted a version
--       (dean is in both the preparer and approver role lists) could
--       previously approve their own submission — the code comment already
--       said self-approval defeats the point of the stage, but only
--       vice_dean was actually blocked from it. ────────────────────────────
CREATE OR REPLACE FUNCTION public.approve_schedule_version(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status public.schedule_version_status;
  v_submitted_by uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд тасдиқ кунанд';
  END IF;

  SELECT status, submitted_by INTO v_status, v_submitted_by FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_status <> 'pending_approval' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд дар ҳолати интизори тасдиқ бошад'; END IF;
  IF v_submitted_by IS NOT NULL AND v_submitted_by = v_user_id THEN
    RAISE EXCEPTION 'FORBIDDEN: наметавонед версияи пешниҳодкардаи худро худ тасдиқ кунед';
  END IF;

  PERFORM set_config('app.schedule_version_transition', 'true', true);
  UPDATE public.schedule_versions
  SET status = 'approved', approved_by = v_user_id, approved_at = now(), updated_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.approve_schedule_version(uuid) TO authenticated;

-- ── 5. publish_schedule_version: defensive empty-snapshot guard + the
--       stale-version (fingerprint) check from fix #2. ─────────────────────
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
  v_current_fingerprint text;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','dean','rector']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Танҳо декан/ректор/супер-админ метавонанд нашр кунанд';
  END IF;

  SELECT * INTO v_version FROM public.schedule_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_version.status <> 'approved' THEN RAISE EXCEPTION 'INVALID_STATE: версия бояд тасдиқшуда бошад'; END IF;
  IF v_version.snapshot IS NULL OR jsonb_typeof(v_version.snapshot) <> 'array' OR jsonb_array_length(v_version.snapshot) = 0 THEN
    RAISE EXCEPTION 'INVALID_STATE: snapshot холӣ аст — нашр кардан манъ аст';
  END IF;

  IF v_version.base_fingerprint IS NOT NULL THEN
    SELECT md5(COALESCE(string_agg(id::text || ':' || extract(epoch FROM updated_at)::text, ',' ORDER BY id), ''))
    INTO v_current_fingerprint
    FROM public.schedule_lessons WHERE group_id = v_version.group_id AND semester_id = v_version.semester_id;
    IF v_current_fingerprint IS DISTINCT FROM v_version.base_fingerprint THEN
      RAISE EXCEPTION 'STALE_VERSION: Ҷадвали зинда пас аз сохтани ин лоиҳа тағйир ёфтааст (эҳтимол тавассути таҳрири мустақим) — лутфан ҷадвалро аз нав созед ва аз нав пешниҳод кунед';
    END IF;
  END IF;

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

-- ── 6. scheduling_rules RLS: add the missing `revoked_at IS NULL` check that
--       every other direct user_roles EXISTS check in this codebase has —
--       without it, a dean/vice_dean whose role assignment was revoked kept
--       permanent write access to their former faculty's scheduling_rules. ─
DROP POLICY IF EXISTS "scheduling rules managed by own faculty dean vice_dean" ON public.scheduling_rules;
CREATE POLICY "scheduling rules managed by own faculty dean vice_dean"
ON public.scheduling_rules FOR ALL TO authenticated
USING (
  faculty_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id
  )
)
WITH CHECK (
  faculty_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      AND ur.role IN ('dean','vice_dean') AND ur.faculty_id = scheduling_rules.faculty_id
  )
);

-- ── 7. schedule_optimizer_runs INSERT policy: scope to the caller's own
--       faculty (was role-only, so a vice_dean of faculty A could log an
--       optimizer run against faculty B's id — an audit-trail integrity gap,
--       not a live-data risk, but worth closing). ──────────────────────────
DROP POLICY IF EXISTS "optimizer runs written by schedule managers" ON public.schedule_optimizer_runs;
CREATE POLICY "optimizer runs written by schedule managers"
ON public.schedule_optimizer_runs FOR INSERT TO authenticated
WITH CHECK (
  public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[])
  OR EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      AND ur.role = ANY (ARRAY['vice_dean','dean','head_of_department','academic_council','registrar']::app_role[])
      AND ur.faculty_id = schedule_optimizer_runs.faculty_id
  )
);

-- ── 8. group_schedule_configs: a BEFORE UPDATE trigger that clears
--       curriculum_semester_number whenever curriculum_plan_id becomes NULL
--       — including when it's nulled by the curriculum_plans FK's own
--       `ON DELETE SET NULL` action (Postgres fires row triggers for FK
--       actions too), which previously left curriculum_semester_number
--       non-null and violated the paired CHECK constraint, making it
--       impossible to delete a curriculum_plans row that any group had
--       linked. ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.clear_curriculum_semester_on_unlink()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.curriculum_plan_id IS NULL THEN
    NEW.curriculum_semester_number := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS clear_curriculum_semester_on_unlink ON public.group_schedule_configs;
CREATE TRIGGER clear_curriculum_semester_on_unlink
BEFORE UPDATE ON public.group_schedule_configs
FOR EACH ROW EXECUTE FUNCTION public.clear_curriculum_semester_on_unlink();

-- ── 9. scheduling_rules: externalize the optimizer/scoring constants that
--       were found still hardcoded in the edge functions (exact-room-match
--       scoring bonus, simulated-annealing initial-temperature factor and
--       cooling rate) — closes the remaining "smuggled-back magic numbers"
--       gap from the code audit. ────────────────────────────────────────────
ALTER TABLE public.scheduling_rules
  ADD COLUMN IF NOT EXISTS exact_room_match_bonus numeric NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS optimizer_initial_temp_factor numeric NOT NULL DEFAULT 0.05,
  ADD COLUMN IF NOT EXISTS optimizer_cooling_rate numeric NOT NULL DEFAULT 0.995;

DO $$
BEGIN
  ALTER TABLE public.scheduling_rules
    ADD CONSTRAINT scheduling_rules_cooling_rate_range CHECK (optimizer_cooling_rate > 0 AND optimizer_cooling_rate < 1);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
