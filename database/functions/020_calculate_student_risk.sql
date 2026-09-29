-- Function/RPC 020: public.calculate_student_risk
-- Source: migration 010 (20260420000006_triple_core_upgrade.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.calculate_student_risk(p_student_id UUID, p_semester_id UUID)
RETURNS public.risk_level AS $$
DECLARE
  v_attendance_pct NUMERIC;
  v_avg_grade      NUMERIC;
  v_composite      NUMERIC;
  v_risk           public.risk_level;
BEGIN
  -- 1. Get Attendance from NB records
  SELECT COALESCE(AVG(attendance_pct), 100) INTO v_attendance_pct
  FROM public.nb_records
  WHERE student_id = p_student_id AND semester_id = p_semester_id;

  -- 2. Get Average Grades (0-100)
  SELECT COALESCE(AVG(grade), 50) INTO v_avg_grade
  FROM public.current_grades g
  JOIN public.lesson_instances li ON g.lesson_instance_id = li.id
  JOIN public.schedule_lessons sl ON li.schedule_lesson_id = sl.id
  WHERE g.student_id = p_student_id AND sl.semester_id = p_semester_id;

  -- 3. Composite Score (40/40/20) - 20 is placeholder for history/exam
  v_composite := (v_attendance_pct * 0.4) + (v_avg_grade * 0.4) + (20); -- Base 20 for now

  -- 4. Determine Level
  IF v_composite < 30 OR v_attendance_pct < 40 THEN v_risk := 'critical';
  ELSIF v_composite < 50 THEN v_risk := 'high';
  ELSIF v_composite < 70 THEN v_risk := 'medium';
  ELSE v_risk := 'low';
  END IF;

  -- 5. Upsert to risk_scores
  INSERT INTO public.risk_scores (student_id, semester_id, attendance_score, rating_score, composite_score, risk_level)
  VALUES (p_student_id, p_semester_id, v_attendance_pct, v_avg_grade, v_composite, v_risk)
  ON CONFLICT (student_id, semester_id) DO UPDATE 
  SET 
    attendance_score = EXCLUDED.attendance_score,
    rating_score = EXCLUDED.rating_score,
    composite_score = EXCLUDED.composite_score,
    risk_level = EXCLUDED.risk_level,
    computed_at = now();

  -- 6. Generate Alert if High/Critical
  IF v_risk IN ('high', 'critical') THEN
    INSERT INTO public.risk_alerts (student_id, semester_id, risk_level, reason)
    VALUES (p_student_id, p_semester_id, v_risk, format('Low stats: Att %s%%, Grade %s', v_attendance_pct::INT, v_avg_grade::INT))
    ON CONFLICT DO NOTHING; -- Avoid spamming
  END IF;

  RETURN v_risk;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
