-- Function/RPC 033: public.recompute_final_result
-- Source: migration 027 (20260430091422_09f6c1d4-7d8b-4ee4-81bd-dc5eec2277f7.sql) — last of 3 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.recompute_final_result(_student_id uuid, _subject_id uuid, _semester_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_r1 NUMERIC; v_r2 NUMERIC; v_exam NUMERIC;
  v_final NUMERIC; v_letter TEXT; v_numeric SMALLINT; v_verbal TEXT;
BEGIN
  SELECT score INTO v_r1 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id
     AND semester_id = _semester_id AND kind = 'R1';

  SELECT score INTO v_r2 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id
     AND semester_id = _semester_id AND kind = 'R2';

  SELECT er.score INTO v_exam
    FROM public.exam_results er
    JOIN public.exams e ON e.id = er.exam_id
   WHERE er.student_id = _student_id
     AND e.subject_id = _subject_id
     AND e.semester_id = _semester_id
     AND e.session = 'regular'
     AND er.is_absent = false
   ORDER BY er.created_at DESC LIMIT 1;

  IF v_r1 IS NOT NULL AND v_r2 IS NOT NULL AND v_exam IS NOT NULL THEN
    -- Official formula: ((R1 + R2) / 4 - 1) + (Exam / 2 + 1)
    v_final   := ROUND(((v_r1 + v_r2) / 4 - 1) + (v_exam / 2 + 1), 2);
    v_final   := GREATEST(0, LEAST(100, v_final));
    v_letter  := public.compute_letter_grade(v_final);
    v_numeric := public.compute_numeric_grade(v_final);
    v_verbal  := public.compute_verbal_label(v_final);
  ELSE
    v_final := NULL; v_letter := NULL; v_numeric := NULL; v_verbal := NULL;
  END IF;

  INSERT INTO public.final_results (
    student_id, subject_id, semester_id,
    r1_score, r2_score, exam_score,
    final_score, letter_grade, numeric_grade, verbal_label,
    is_passed, computed_at
  ) VALUES (
    _student_id, _subject_id, _semester_id,
    v_r1, v_r2, v_exam,
    v_final, v_letter, v_numeric, v_verbal,
    CASE WHEN v_final IS NULL THEN NULL ELSE v_final >= 50 END,
    now()
  )
  ON CONFLICT (student_id, subject_id, semester_id) DO UPDATE SET
    r1_score           = EXCLUDED.r1_score,
    r2_score           = EXCLUDED.r2_score,
    exam_score         = EXCLUDED.exam_score,
    final_score        = EXCLUDED.final_score,
    letter_grade       = EXCLUDED.letter_grade,
    numeric_grade      = EXCLUDED.numeric_grade,
    verbal_label       = EXCLUDED.verbal_label,
    is_passed          = EXCLUDED.is_passed,
    computed_at        = now(),
    recalculated_count = final_results.recalculated_count + 1,
    recalculated_at    = now(),
    recalculated_by    = auth.uid();
END;
$function$;
