-- The AY 2026-2027 Semester 1 verification found that the 744 real
-- schedule_lessons rows generated for the target semester were written
-- entirely through save_schedule_transaction() (the AI Generator's per-group
-- "Save" RPC) — schedule_versions has ZERO rows for that semester, meaning
-- the draft/approval/publish workflow was never used for this bulk
-- generation. The notify-on-publish logic added in
-- 20260906100000_notify_on_schedule_publish.sql lives inside
-- publish_schedule_version() and therefore never fired for any of these 744
-- lessons — confirmed live: the demo teacher account has zero notifications.
--
-- This is the actual production write path in practice, so the notification
-- logic is extended here too (same four recipient groups, same content
-- shape) rather than only existing in the path that turned out to be
-- unused. Every line above the new block is byte-for-byte unchanged from
-- 20260624000001_save_schedule_transaction.sql.
CREATE OR REPLACE FUNCTION public.save_schedule_transaction(
  p_group_id    UUID,
  p_semester_id UUID,
  p_mode        TEXT,   -- 'overwrite' | 'incremental'
  p_lessons     JSONB   -- JSON array of lesson objects
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id  UUID;
  v_allowed  BOOLEAN := FALSE;
  v_deleted  INTEGER := 0;
  v_inserted INTEGER := 0;
  v_skipped  INTEGER := 0;
  v_lesson   JSONB;
  v_group_name text;
  v_faculty_id uuid;
  v_curator_id uuid;
BEGIN
  -- 1. Authenticated user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Тасдиқ лозим аст';
  END IF;

  -- 2. Role gate (vice_dean, dean, head_of_department, academic_council, registrar, super_admin)
  SELECT EXISTS (
    SELECT 1
    FROM   user_roles
    WHERE  user_id     = v_user_id
      AND  role        IN (
             'super_admin','vice_dean','dean',
             'head_of_department','academic_council','registrar'
           )
      AND  revoked_at IS NULL
  ) INTO v_allowed;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'FORBIDDEN: Ба ин амал иҷозат нест';
  END IF;

  -- 3. Input validation
  IF p_group_id IS NULL OR p_semester_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_INPUT: group_id ва semester_id лозиманд';
  END IF;
  IF p_mode NOT IN ('overwrite', 'incremental') THEN
    RAISE EXCEPTION 'INVALID_MODE: overwrite ё incremental бошад';
  END IF;
  IF p_lessons IS NULL OR jsonb_typeof(p_lessons) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_LESSONS: массиви JSON лозим аст';
  END IF;

  -- 4. Overwrite: delete all existing lessons for this group+semester
  IF p_mode = 'overwrite' THEN
    DELETE FROM schedule_lessons
    WHERE  group_id    = p_group_id
      AND  semester_id = p_semester_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  END IF;

  -- 5. Insert each lesson
  FOR v_lesson IN SELECT * FROM jsonb_array_elements(p_lessons) LOOP

    -- Incremental: skip already-occupied (weekday, slot, week_type) for this group
    IF p_mode = 'incremental' THEN
      IF EXISTS (
        SELECT 1
        FROM   schedule_lessons
        WHERE  group_id      = p_group_id
          AND  semester_id   = p_semester_id
          AND  weekday       = (v_lesson->>'weekday')::weekday
          AND  time_slot_id  = (v_lesson->>'time_slot_id')::UUID
          AND  week_type     = COALESCE(
                                 (v_lesson->>'week_type')::week_type,
                                 'weekly'
                               )
      ) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;
    END IF;

    INSERT INTO schedule_lessons (
      group_id,
      semester_id,
      weekday,
      time_slot_id,
      subject_id,
      teacher_id,
      classroom_id,
      lesson_kind,
      week_type,
      subgroup,
      notes
    ) VALUES (
      p_group_id,
      p_semester_id,
      (v_lesson->>'weekday')::weekday,
      (v_lesson->>'time_slot_id')::UUID,
      (v_lesson->>'subject_id')::UUID,
      (v_lesson->>'teacher_id')::UUID,
      NULLIF(v_lesson->>'classroom_id', '')::UUID,
      COALESCE(v_lesson->>'lesson_kind', 'lecture'),
      COALESCE((v_lesson->>'week_type')::week_type, 'weekly'),
      NULLIF(v_lesson->>'subgroup', '')::SMALLINT,
      COALESCE(v_lesson->>'notes', '')
    );
    v_inserted := v_inserted + 1;
  END LOOP;

  -- 6. Notify affected people — only when something actually changed, so a
  --    no-op incremental save (v_inserted = 0) doesn't spam everyone.
  IF v_inserted > 0 THEN
    SELECT g.name, g.faculty_id, g.curator_id INTO v_group_name, v_faculty_id, v_curator_id
    FROM public.groups g WHERE g.id = p_group_id;

    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT DISTINCT sl.teacher_id,
      'Ҷадвали дарсӣ сабт шуд',
      'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' сабт/навсозӣ шуд.',
      'schedule_published', '/teacher/schedule'
    FROM public.schedule_lessons sl
    WHERE sl.group_id = p_group_id AND sl.semester_id = p_semester_id;

    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT s.user_id,
      'Ҷадвали дарсии шумо навсозӣ шуд',
      'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' акнун дастрас аст.',
      'schedule_published', '/student/schedule'
    FROM public.students s
    WHERE s.group_id = p_group_id AND s.status = 'active' AND s.deleted_at IS NULL;

    IF v_curator_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, body, type, link)
      VALUES (v_curator_id,
        'Ҷадвали гурӯҳи шумо навсозӣ шуд',
        'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ', ки шумо куратор ҳастед, сабт шуд.',
        'schedule_published', '/curator/schedule');
    END IF;

    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT ur.user_id,
      'Ҷадвал навсозӣ шуд',
      'Ҷадвали дарсии гурӯҳи ' || COALESCE(v_group_name, '—') || ' барои факултети шумо сабт шуд.',
      'schedule_published', '/vice-dean/ai-schedule'
    FROM public.user_roles ur
    WHERE ur.faculty_id = v_faculty_id
      AND ur.role = ANY (ARRAY['dean','vice_dean']::app_role[])
      AND ur.revoked_at IS NULL;
  END IF;

  RETURN jsonb_build_object(
    'ok',       true,
    'deleted',  v_deleted,
    'inserted', v_inserted,
    'skipped',  v_skipped
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_schedule_transaction(UUID, UUID, TEXT, JSONB)
  TO authenticated;

COMMENT ON FUNCTION public.save_schedule_transaction IS
  'Atomic overwrite/incremental save for schedule_lessons. '
  'Validates role inside; SECURITY DEFINER to run delete+insert in one transaction. '
  'Notifies teachers/students/curator/dean when lessons are actually inserted.';
