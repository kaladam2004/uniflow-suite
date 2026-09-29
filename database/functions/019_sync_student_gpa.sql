-- Function/RPC 019: public.sync_student_gpa
-- Source: migration 008 (20260420000004_completion_logic.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.sync_student_gpa(_student_id UUID)
RETURNS VOID AS $$
DECLARE
  v_gpa NUMERIC(3,2);
  v_credits NUMERIC(5,1);
BEGIN
  SELECT 
    COALESCE(SUM(public.score_to_point(fr.final_score) * cs.credits) / NULLIF(SUM(cs.credits), 0), 0),
    COALESCE(SUM(cs.credits), 0)
  INTO v_gpa, v_credits
  FROM public.final_results fr
  JOIN public.curriculum_subjects cs ON cs.subject_id = fr.subject_id
  JOIN public.students s ON s.id = fr.student_id
  -- We only count results that are tied to the student's curriculum
  WHERE fr.student_id = _student_id;

  UPDATE public.students 
  SET gpa = v_gpa, total_credits = v_credits 
  WHERE id = _student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
