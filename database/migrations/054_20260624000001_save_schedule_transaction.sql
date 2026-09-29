-- save_schedule_transaction
-- Atomic overwrite or incremental insert for schedule_lessons.
-- Runs as SECURITY DEFINER so the delete+insert executes in a single
-- transaction even when RLS is active; roles are verified manually.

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

  RETURN jsonb_build_object(
    'ok',       true,
    'deleted',  v_deleted,
    'inserted', v_inserted,
    'skipped',  v_skipped
  );
END;
$$;

-- Grant execute to authenticated users
-- (role check is inside the function)
GRANT EXECUTE ON FUNCTION public.save_schedule_transaction(UUID, UUID, TEXT, JSONB)
  TO authenticated;

COMMENT ON FUNCTION public.save_schedule_transaction IS
  'Atomic overwrite/incremental save for schedule_lessons. '
  'Validates role inside; SECURITY DEFINER to run delete+insert in one transaction.';
