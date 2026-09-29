-- Function/RPC 099: public._calculate_student_risk_ml_core
-- Source: migration 156 (20260914233152_ml_risk_out_of_distribution_guard.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public._calculate_student_risk_ml_core(p_student_id UUID, p_semester_id UUID)
RETURNS public.risk_level
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course              NUMERIC;
  v_n_grades            NUMERIC;
  v_n_semesters         NUMERIC;
  v_n_homework          NUMERIC;
  v_hw_completion       NUMERIC;
  v_n_attendance        NUMERIC;
  v_attendance_rate     NUMERIC;

  v_mean   NUMERIC[] := ARRAY[2.3838235294117647, 8.31764705882353, 1.964705882352941, 24.358823529411765, 0.9394025735294117, 110.42794117647058, 0.9352941176470588];
  v_scale  NUMERIC[] := ARRAY[1.1368312894281287, 1.7334885921060856, 0.18452220166303754, 1.4874213072726563, 0.049956315225174075, 33.384754999093225, 0.24600616078031298];
  v_coef   NUMERIC[] := ARRAY[0.08851238358340284, -0.21572000378901376, 0.5876983591034074, -0.6279974308681238, 0.12243494726098061, 0.5230100350410909, -1.7164225466492777];
  v_intercept CONSTANT NUMERIC := -0.8199169056707561;

  -- Real active students cluster at proba 0.28 (max 0.416 in the training
  -- set — ML_RISK_MODEL.md §5); nothing in training ever pushed a single
  -- feature this far from its mean. Past this, the model is extrapolating
  -- into territory it was never fit on, not making a calibrated prediction.
  OOD_Z_THRESHOLD CONSTANT NUMERIC := 4.0;

  v_x NUMERIC[7];
  v_z NUMERIC := 0;
  v_max_abs_z NUMERIC := 0;
  v_z_i NUMERIC;
  v_proba NUMERIC;
  v_risk  public.risk_level;
  v_explanation TEXT;
  v_top_factor TEXT;
  v_is_ood BOOLEAN;
  v_rating_score NUMERIC;
  v_composite_score NUMERIC;
BEGIN
  -- ── real features, computed the same way as the training pipeline ──
  SELECT course INTO v_course FROM public.students WHERE id = p_student_id;
  v_course := COALESCE(v_course, 2);

  SELECT count(*) INTO v_n_grades
  FROM public.final_results WHERE student_id = p_student_id;

  SELECT count(DISTINCT semester_id) INTO v_n_semesters
  FROM public.final_results WHERE student_id = p_student_id;

  SELECT count(*) INTO v_n_homework
  FROM public.homework_submissions WHERE student_id = p_student_id;

  SELECT CASE WHEN count(*) = 0 THEN NULL
         ELSE count(*) FILTER (WHERE status = 'graded' AND score IS NOT NULL)::NUMERIC / count(*)
         END INTO v_hw_completion
  FROM public.homework_submissions WHERE student_id = p_student_id;

  SELECT count(*) INTO v_n_attendance
  FROM public.attendance WHERE student_id = p_student_id;

  SELECT CASE WHEN count(*) = 0 THEN NULL
         ELSE count(*) FILTER (WHERE status = 'present')::NUMERIC / count(*)
         END INTO v_attendance_rate
  FROM public.attendance WHERE student_id = p_student_id;

  v_x[1] := v_course;
  v_x[2] := v_n_grades;
  v_x[3] := v_n_semesters;
  v_x[4] := v_n_homework;
  v_x[5] := COALESCE(v_hw_completion, 0.9583333333333334);
  v_x[6] := v_n_attendance;
  v_x[7] := COALESCE(v_attendance_rate, 1.0);

  FOR i IN 1..7 LOOP
    v_z_i := (v_x[i] - v_mean[i]) / v_scale[i];
    v_max_abs_z := GREATEST(v_max_abs_z, abs(v_z_i));
    v_z := v_z + v_coef[i] * v_z_i;
  END LOOP;
  v_z := v_z + v_intercept;
  v_proba := 1.0 / (1.0 + exp(-v_z));
  v_is_ood := v_max_abs_z > OOD_Z_THRESHOLD;

  v_top_factor := CASE
    WHEN v_x[7] < 0.7 THEN format('Ҳозиршавии паст (%s%%)', round(v_x[7]*100))
    WHEN v_x[5] < 0.85 THEN format('Иҷрои пасти кори хонагӣ (%s%%)', round(v_x[5]*100))
    WHEN v_x[4] < 10 THEN format('Шумораи ками супоришҳои сабтшуда (%s)', v_x[4]::INT)
    WHEN v_x[6] < 40 THEN format('Сабти ками ҳозиршавӣ (%s маротиба)', v_x[6]::INT)
    ELSE NULL
  END;

  IF NOT v_is_ood THEN
    -- ── normal path: input is inside the range the model was trained on ──
    IF v_proba >= 0.50 THEN v_risk := 'critical';
    ELSIF v_proba >= 0.42 THEN v_risk := 'high';
    ELSIF v_proba >= 0.35 THEN v_risk := 'medium';
    ELSE v_risk := 'low';
    END IF;

    v_explanation := format(
      'Пешбинии модели ML (эҳтимолияти хатар: %s%%): %s. Асос: ҳозиршавӣ %s%%, супоришҳои хонагии сабтшуда %s (иҷрошуда %s%%), сабти ҳозиршавӣ %s маротиба, %s семестри дарсӣ.',
      round(v_proba*100), COALESCE(v_top_factor, 'Аломати мушаххаси баланд ёфт нашуд — модел ба омезиши хурди чанд омил такя мекунад'),
      round(v_x[7]*100), v_x[4]::INT, round(v_x[5]*100), v_x[6]::INT, v_x[3]::INT
    );
    v_rating_score := v_proba * 100;
    v_composite_score := (1 - v_proba) * 100;
  ELSE
    -- ── out-of-distribution: this student's raw numbers are far outside
    -- anything the model was trained on (see header comment) — a specific
    -- ML percentage here would be extrapolation, not a prediction. Fall
    -- back to the same plain thresholds already used above for
    -- v_top_factor: flag only if one of them is actually breached, and say
    -- so in plain terms with no percentage claim attached.
    IF v_top_factor IS NOT NULL THEN
      v_risk := 'high';
      v_explanation := format(
        'Ҳушдор (аз рӯи меъёри оддӣ — на модели ML, чунки нишондиҳандаҳои ин донишҷӯ аз доираи маълумоти омӯзиши модел берунанд): %s. Асос: ҳозиршавӣ %s%%, супоришҳои хонагии сабтшуда %s (иҷрошуда %s%%), сабти ҳозиршавӣ %s маротиба, %s семестри дарсӣ.',
        v_top_factor, round(v_x[7]*100), v_x[4]::INT, round(v_x[5]*100), v_x[6]::INT, v_x[3]::INT
      );
    ELSE
      v_risk := 'low';
      v_explanation := NULL;
    END IF;
    -- Keep risk_scores.rating_score/composite_score bounded and honest —
    -- derived from the real attendance rate, not the unreliable v_proba.
    v_rating_score := (1 - v_x[7]) * 100;
    v_composite_score := v_x[7] * 100;
  END IF;

  INSERT INTO public.risk_scores (student_id, semester_id, attendance_score, rating_score, exam_score_val, composite_score, risk_level)
  VALUES (p_student_id, p_semester_id, COALESCE(v_attendance_rate, 1.0) * 100, v_rating_score, 0, v_composite_score, v_risk)
  ON CONFLICT (student_id, semester_id) DO UPDATE
  SET attendance_score = EXCLUDED.attendance_score,
      rating_score = EXCLUDED.rating_score,
      composite_score = EXCLUDED.composite_score,
      risk_level = EXCLUDED.risk_level,
      computed_at = now();

  IF v_risk IN ('high', 'critical') AND v_explanation IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.risk_alerts
      WHERE student_id = p_student_id AND semester_id = p_semester_id
        AND risk_level = v_risk AND is_resolved = false
    ) THEN
      INSERT INTO public.risk_alerts (student_id, semester_id, risk_level, reason)
      VALUES (p_student_id, p_semester_id, v_risk, v_explanation);
    END IF;
  ELSE
    -- A fresh computation no longer supports high/critical (exactly the
    -- reported case: the 2026-09-09 alert was 'critical' from the pre-fix
    -- 99% reading; today's corrected computation is 'low'). Leaving that
    -- stale alert sitting there unresolved would keep showing the same
    -- misleading warning even after this migration ships — auto-resolve
    -- anything still open that the current data no longer backs up.
    UPDATE public.risk_alerts
    SET is_resolved = true, resolved_at = now()
    WHERE student_id = p_student_id AND semester_id = p_semester_id AND is_resolved = false;
  END IF;

  RETURN v_risk;
END;
$$;
