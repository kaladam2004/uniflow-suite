-- Function/RPC 050: public.check_exam_conflicts
-- Source: migration 096 (20260905090131_6748092c-84cd-4940-b2d1-e61f13adff80.sql) — last of 2 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.check_exam_conflicts()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_conflict RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
  IF NEW.classroom_id IS NOT NULL THEN
    SELECT e.id, e.exam_date, e.duration_minutes INTO v_conflict
    FROM public.exams e
    WHERE e.classroom_id = NEW.classroom_id AND e.id <> NEW.id AND e.status <> 'archived'
      AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
          && tstzrange(NEW.exam_date, NEW.exam_date + make_interval(mins => NEW.duration_minutes))
    LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Толор дар ин вақт аллакай банд аст (имтиҳони % ба % — %)',
        v_conflict.id, v_conflict.exam_date, v_conflict.duration_minutes USING ERRCODE = '23P01';
    END IF;
  END IF;
  SELECT e.id, e.exam_date, e.duration_minutes INTO v_conflict
  FROM public.exams e
  WHERE e.examiner_id = NEW.examiner_id AND e.id <> NEW.id AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(NEW.exam_date, NEW.exam_date + make_interval(mins => NEW.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Имтиҳонсанҷ дар ин вақт аллакай дар имтиҳони дигар банд аст (имтиҳони % ба % — %)',
      v_conflict.id, v_conflict.exam_date, v_conflict.duration_minutes USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END; $$;
