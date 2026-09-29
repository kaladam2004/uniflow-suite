-- Function/RPC 051: public.check_proctor_conflicts
-- Source: migration 096 (20260905090131_6748092c-84cd-4940-b2d1-e61f13adff80.sql) — last of 2 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.check_proctor_conflicts()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_this RECORD; v_conflict RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
  SELECT exam_date, duration_minutes INTO v_this FROM public.exams WHERE id = NEW.exam_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT e.id INTO v_conflict FROM public.exams e
  WHERE e.examiner_id = NEW.teacher_id AND e.id <> NEW.exam_id AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(v_this.exam_date, v_this.exam_date + make_interval(mins => v_this.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Ин омӯзгор дар ин вақт ҳамчун имтиҳонсанҷи имтиҳони дигар банд аст (%)', v_conflict.id USING ERRCODE = '23P01';
  END IF;
  SELECT ep.id INTO v_conflict FROM public.exam_proctors ep
  JOIN public.exams e ON e.id = ep.exam_id
  WHERE ep.teacher_id = NEW.teacher_id AND ep.id <> NEW.id AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(v_this.exam_date, v_this.exam_date + make_interval(mins => v_this.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Ин омӯзгор дар ин вақт аллакай ба ҳайси назоратчӣ дар имтиҳони дигар таъин шудааст (%)', v_conflict.id USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END; $$;
