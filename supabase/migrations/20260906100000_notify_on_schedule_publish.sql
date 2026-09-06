-- Notification-on-publish: the AY 2026-2027 Semester 1 readiness audit found
-- zero code path anywhere in this repo that creates a notification when a
-- schedule is published — teachers, students, curators, and deans had no way
-- to learn a new schedule existed short of navigating to it themselves.
--
-- Implemented inside publish_schedule_version() itself (CREATE OR REPLACE,
-- everything above the new block is byte-for-byte unchanged from
-- 20260905160000_phase2_hardening_fixes.sql) rather than in frontend code,
-- so every caller gets it automatically and it can't be forgotten by a
-- future one. Runs after the publish itself succeeds, inside the same
-- transaction — if notification insertion fails, the whole publish rolls
-- back, which is the correct behavior for a SECURITY DEFINER RPC (partial
-- success would leave the version marked published with nobody told).
--
-- Recipients, matching the four roles named in the task:
--   * every teacher with a lesson in the group's live schedule for this semester
--   * every active student in the group
--   * the group's curator (via groups.curator_id — the more complete of the
--     two curator-assignment mechanisms found this session: 26/31 groups vs
--     2/16 user_roles rows; reconciling the two mechanisms into one canonical
--     source is a separate, still-open task, not something this migration
--     decides)
--   * every dean/vice_dean of the group's faculty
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
  v_group_name text;
  v_faculty_id uuid;
  v_curator_id uuid;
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

  -- ── Notify everyone the new schedule concerns ──────────────────────────
  SELECT g.name, g.faculty_id, g.curator_id INTO v_group_name, v_faculty_id, v_curator_id
  FROM public.groups g WHERE g.id = v_version.group_id;

  -- Teachers with a lesson in this group's now-live schedule.
  INSERT INTO public.notifications (user_id, title, body, type, link)
  SELECT DISTINCT sl.teacher_id,
    'Ҷадвали дарсӣ нашр шуд',
    'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' нашр шуд ва дар ҷадвали шумо намоён аст.',
    'schedule_published', '/teacher/schedule'
  FROM public.schedule_lessons sl
  WHERE sl.group_id = v_version.group_id AND sl.semester_id = v_version.semester_id;

  -- Active students of the group.
  INSERT INTO public.notifications (user_id, title, body, type, link)
  SELECT s.user_id,
    'Ҷадвали дарсии шумо нашр шуд',
    'Ҷадвали нави дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' акнун дастрас аст.',
    'schedule_published', '/student/schedule'
  FROM public.students s
  WHERE s.group_id = v_version.group_id AND s.status = 'active' AND s.deleted_at IS NULL;

  -- Group's curator, if assigned.
  IF v_curator_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, body, type, link)
    VALUES (v_curator_id,
      'Ҷадвали гурӯҳи шумо нашр шуд',
      'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ', ки шумо куратор ҳастед, нашр шуд.',
      'schedule_published', '/curator/schedule');
  END IF;

  -- Dean(s) / vice_dean(s) of the faculty.
  INSERT INTO public.notifications (user_id, title, body, type, link)
  SELECT ur.user_id,
    'Ҷадвал нашр шуд',
    'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' барои факултети шумо нашр шуд.',
    'schedule_published', '/vice-dean/ai-schedule'
  FROM public.user_roles ur
  WHERE ur.faculty_id = v_faculty_id
    AND ur.role = ANY (ARRAY['dean','vice_dean']::app_role[])
    AND ur.revoked_at IS NULL;

  RETURN jsonb_build_object('ok', true, 'inserted', v_inserted, 'updated', v_updated, 'deleted', v_deleted);
END;
$$;
GRANT EXECUTE ON FUNCTION public.publish_schedule_version(uuid) TO authenticated;
