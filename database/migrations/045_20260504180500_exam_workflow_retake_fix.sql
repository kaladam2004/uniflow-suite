-- Align exam retake automation with current exam_session enum values.
CREATE OR REPLACE FUNCTION public.handle_exam_result()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If score is low, auto-create first retake exam placeholder if not exists.
  IF NEW.score < 50 AND NOT NEW.is_absent THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.exams e
      WHERE e.subject_id = (SELECT subject_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.group_id = (SELECT group_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.session = 'retake1'
    ) THEN
      INSERT INTO public.exams (semester_id, subject_id, group_id, examiner_id, exam_date, session, notes)
      SELECT semester_id, subject_id, group_id, examiner_id, exam_date + interval '7 days', 'retake1'::public.exam_session, 'Auto-generated for failed results'
      FROM public.exams
      WHERE id = NEW.exam_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
