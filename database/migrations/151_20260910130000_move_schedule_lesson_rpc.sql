-- Single-lesson, real-time-validated move for the new AI Schedule drag-and-
-- drop editor (Week View). One SECURITY DEFINER transaction does
-- validate -> write -> notify -> return, so a Postgres exception at any
-- validation step rolls back everything automatically ("auto-revert on
-- conflict" needs no separate client-side compensation logic), and the
-- notification insert (RLS on notifications only allows a user to insert
-- their OWN row — see publish_schedule_version's same reasoning) can only
-- happen from server-side code running as this function's definer.
--
-- Ports checks that already exist but were scattered/whole-schedule-only:
--   - teacher/room/group double-booking: enforced for free by the existing
--     unique indexes (ix_sl_no_teacher_conflict / ix_sl_no_classroom_conflict /
--     ix_sl_no_group_conflict) on schedule_lessons — caught here as 23505
--     and re-raised with a friendly message.
--   - teacher availability: same semantics as _scheduler.ts's fitsAvailability
--     (no rows for that weekday = unconstrained; otherwise slot must fit
--     inside one window).
--   - daily load cap: scheduling_rules.max_teacher_daily (faculty override,
--     else the global default row).
--   - room type/capacity: same mapping as _scoring.ts's roomTypeMatch, plus
--     classrooms.capacity vs live active-student count, same as
--     schedule-conflicts/index.ts's room_capacity_exceeded check.
CREATE OR REPLACE FUNCTION public.move_schedule_lesson(
  p_lesson_id uuid,
  p_weekday public.weekday,
  p_time_slot_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_lesson public.schedule_lessons%ROWTYPE;
  v_slot public.time_slots%ROWTYPE;
  v_room public.classrooms%ROWTYPE;
  v_group_name text;
  v_curator_id uuid;
  v_faculty_id uuid;
  v_max_daily smallint;
  v_daily_count int;
  v_group_size int;
  v_fits boolean;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT public.has_any_role(v_user_id, ARRAY['super_admin','vice_dean','registrar']::app_role[]) THEN
    RAISE EXCEPTION 'FORBIDDEN: Шумо барои таҳрири ҷадвал ҳуқуқ надоред';
  END IF;

  SELECT * INTO v_lesson FROM public.schedule_lessons WHERE id = p_lesson_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Дарс ёфт нашуд'; END IF;

  SELECT * INTO v_slot FROM public.time_slots WHERE id = p_time_slot_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Слоти вақт ёфт нашуд'; END IF;

  -- No-op move (dropped back onto its own cell) — nothing to validate/write.
  IF v_lesson.weekday = p_weekday AND v_lesson.time_slot_id = p_time_slot_id THEN
    RETURN jsonb_build_object('ok', true, 'noop', true);
  END IF;

  SELECT g.faculty_id INTO v_faculty_id FROM public.groups g WHERE g.id = v_lesson.group_id;

  -- ── Teacher availability (fitsAvailability parity: no rows = unconstrained) ──
  IF EXISTS (SELECT 1 FROM public.teacher_availability ta WHERE ta.teacher_id = v_lesson.teacher_id AND ta.weekday = p_weekday) THEN
    SELECT EXISTS (
      SELECT 1 FROM public.teacher_availability ta
      WHERE ta.teacher_id = v_lesson.teacher_id AND ta.weekday = p_weekday
        AND v_slot.start_time >= ta.start_time AND v_slot.end_time <= ta.end_time
    ) INTO v_fits;
    IF NOT v_fits THEN
      RAISE EXCEPTION 'CONFLICT: Омӯзгор дар ин вақт дастрас нест';
    END IF;
  END IF;

  -- ── Daily load cap (scheduling_rules.max_teacher_daily, faculty override > global) ──
  SELECT max_teacher_daily INTO v_max_daily FROM public.scheduling_rules WHERE faculty_id = v_faculty_id;
  IF v_max_daily IS NULL THEN
    SELECT max_teacher_daily INTO v_max_daily FROM public.scheduling_rules WHERE faculty_id IS NULL;
  END IF;
  v_max_daily := COALESCE(v_max_daily, 3);

  SELECT count(*) INTO v_daily_count
  FROM public.schedule_lessons sl
  WHERE sl.teacher_id = v_lesson.teacher_id AND sl.semester_id = v_lesson.semester_id
    AND sl.weekday = p_weekday AND sl.id <> v_lesson.id;
  IF v_daily_count >= v_max_daily THEN
    RAISE EXCEPTION 'CONFLICT: Меъёри рӯзонаи дарсҳои омӯзгор пур шудааст';
  END IF;

  -- ── Room type + capacity (only if this lesson has a room assigned) ──
  IF v_lesson.classroom_id IS NOT NULL THEN
    SELECT * INTO v_room FROM public.classrooms c WHERE c.id = v_lesson.classroom_id;
    IF FOUND THEN
      IF NOT (
        (v_lesson.lesson_kind = 'lecture' AND v_room.type = 'lecture') OR
        (v_lesson.lesson_kind = 'lab' AND v_room.type IN ('laboratory','computer')) OR
        (v_lesson.lesson_kind = 'seminar' AND v_room.type IN ('lecture','seminar')) OR
        (v_lesson.lesson_kind = 'consultation')
      ) THEN
        RAISE EXCEPTION 'CONFLICT: Навъи утоқ ба намуди дарс мувофиқ нест';
      END IF;

      SELECT count(*) INTO v_group_size FROM public.students s
      WHERE s.group_id = v_lesson.group_id AND s.status = 'active' AND s.deleted_at IS NULL;
      IF v_group_size > v_room.capacity THEN
        RAISE EXCEPTION 'CONFLICT: Утоқ барои ин гурӯҳ хеле хурд аст (ғунҷоиш %, гурӯҳ %)', v_room.capacity, v_group_size;
      END IF;
    END IF;
  END IF;

  -- ── Write (teacher/room/group double-booking enforced by the existing
  --    unique indexes — a collision here means this exact real-time
  --    validation still lost a race to a concurrent write). ──
  BEGIN
    UPDATE public.schedule_lessons
    SET weekday = p_weekday, time_slot_id = p_time_slot_id, updated_at = now()
    WHERE id = p_lesson_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'CONFLICT: Ин вақт аллакай банд аст (омӯзгор, утоқ ё гурӯҳ)';
  END;

  -- ── Notify (same recipients/shape as publish_schedule_version) ──
  SELECT g.name, g.curator_id INTO v_group_name, v_curator_id FROM public.groups g WHERE g.id = v_lesson.group_id;

  INSERT INTO public.notifications (user_id, title, body, type, link)
  VALUES (v_lesson.teacher_id, 'Ҷадвали дарсӣ тағйир ёфт',
    'Дарси гурӯҳи ' || COALESCE(v_group_name, '—') || ' ба вақти дигар гузаронида шуд.',
    'schedule_lesson_moved', '/teacher/schedule');

  INSERT INTO public.notifications (user_id, title, body, type, link)
  SELECT s.user_id, 'Ҷадвали дарсии шумо тағйир ёфт',
    'Дарси гурӯҳи ' || COALESCE(v_group_name, '—') || ' ба вақти дигар гузаронида шуд.',
    'schedule_lesson_moved', '/student/schedule'
  FROM public.students s WHERE s.group_id = v_lesson.group_id AND s.status = 'active' AND s.deleted_at IS NULL;

  IF v_curator_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, body, type, link)
    VALUES (v_curator_id, 'Ҷадвали гурӯҳи шумо тағйир ёфт',
      'Дарси гурӯҳи ' || COALESCE(v_group_name, '—') || ', ки шумо куратор ҳастед, ба вақти дигар гузаронида шуд.',
      'schedule_lesson_moved', '/curator/schedule');
  END IF;

  RETURN jsonb_build_object('ok', true, 'lesson_id', p_lesson_id, 'weekday', p_weekday, 'time_slot_id', p_time_slot_id);
END;
$$;
GRANT EXECUTE ON FUNCTION public.move_schedule_lesson(uuid, public.weekday, uuid) TO authenticated;
