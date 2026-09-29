-- Function/RPC 052: public.handle_exam_result
-- Source: migration 096 (20260905090131_6748092c-84cd-4940-b2d1-e61f13adff80.sql) — last of 4 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.handle_exam_result()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_semester_id UUID;
BEGIN
  IF NEW.score < 50 AND NOT NEW.is_absent THEN
    SELECT semester_id INTO v_semester_id FROM public.exams WHERE id = NEW.exam_id;
    IF NOT EXISTS (
      SELECT 1 FROM public.exams e
      WHERE e.subject_id = (SELECT subject_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.group_id = (SELECT group_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.semester_id = v_semester_id
        AND e.session = 'retake1'
    ) THEN
      INSERT INTO public.exams (semester_id, subject_id, group_id, examiner_id, exam_date, session, notes)
      SELECT semester_id, subject_id, group_id, examiner_id, exam_date + interval '7 days', 'retake1'::public.exam_session, 'Auto-generated for failed results'
      FROM public.exams WHERE id = NEW.exam_id;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
