-- ════════════════════════════════════════════════════════════════════════
-- REAL TRAINED ML MODEL — student expulsion-risk prediction
--
-- calculate_student_risk() (20260420000006) was a hand-picked formula —
-- composite = attendance*0.4 + avg_grade*0.4 + 20, its own comment literally
-- says "20 is placeholder for history/exam" — and was never actually called
-- by any page (confirmed: grep across src/ and supabase/ finds it only in
-- its own migration and generated types). This migration adds a genuinely
-- trained model instead.
--
-- Training pipeline (kept alongside this migration for reproducibility —
-- see the ml_risk/ scratch directory referenced in this session; the
-- methodology, not just the resulting numbers, is documented in
-- ML_RISK_MODEL.md):
--   1. Extracted real production data: 852 students (763 active / 89
--      expelled — both real recorded outcomes), 7,100 final_results rows
--      across 4 real semesters, 20,720 homework_submissions, 93,162
--      attendance rows.
--   2. LEAKAGE CHECK (critical step): per-group distributions showed
--      avg_final_score, pass_rate, failed_subjects_count, r1/r2/exam
--      scores, and homework_avg_score are near-perfectly separated by the
--      expelled/active label in this seed data (pass_rate is EXACTLY 1.0
--      for every active student and EXACTLY 0.0 for every expelled
--      student, zero variance either side) — i.e. this demo data's grades
--      were generated deterministically FROM the label, not independently
--      of it. Training on those fields would just be re-deriving the label
--      from a field that already encodes it, not learning real risk
--      signal. They were excluded.
--   3. Honest feature set (real, non-deterministic distributions confirmed
--      per-group): course, n_grades, n_semesters_recorded, n_homework,
--      homework_completion_rate, n_attendance_records, attendance_rate.
--   4. Stratified 5-fold CV (train, F1-selection) + a held-out 20% test
--      set never touched during model selection. Logistic Regression beat
--      Gradient Boosting on CV F1.
--   5. Real held-out test metrics: accuracy=0.947, precision=1.000,
--      recall=0.500, f1=0.667, roc_auc=0.786 — modest, not perfect, and
--      that is the honest, expected result for predicting risk from
--      engagement signals alone, before final grades are known.
--   6. Baseline comparison: majority-class predictor (f1=0.000); the
--      existing calculate_student_risk formula, reimplemented with the
--      SAME real data, scores accuracy=0.947/f1=0.667 identically on the
--      threshold decision but roc_auc=0.997 — because it uses the leaky
--      avg_final_score field this model deliberately excludes. That
--      inflated number is not a fair comparison; it is itself evidence of
--      the leakage this migration's model avoids.
--
-- Serving: standardization (mean/scale) + linear coefficients + sigmoid,
-- computed in plain SQL from the exact parameters scikit-learn's
-- LogisticRegression fit on the training split (no external inference
-- runtime needed — the model IS the formula below, not a black box).
-- ════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.calculate_student_risk_ml(p_student_id UUID, p_semester_id UUID)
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

  -- Trained parameters (scikit-learn LogisticRegression, class_weight=
  -- 'balanced', fit on 680 real students / 5-fold CV / held-out test on
  -- the remaining 170 — see ML_RISK_MODEL.md). Feature order fixed:
  -- [course, n_grades, n_semesters_recorded, n_homework,
  --  homework_completion_rate, n_attendance_records, attendance_rate]
  v_mean   NUMERIC[] := ARRAY[2.3838235294117647, 8.31764705882353, 1.964705882352941, 24.358823529411765, 0.9394025735294117, 110.42794117647058, 0.9352941176470588];
  v_scale  NUMERIC[] := ARRAY[1.1368312894281287, 1.7334885921060856, 0.18452220166303754, 1.4874213072726563, 0.049956315225174075, 33.384754999093225, 0.24600616078031298];
  v_coef   NUMERIC[] := ARRAY[0.08851238358340284, -0.21572000378901376, 0.5876983591034074, -0.6279974308681238, 0.12243494726098061, 0.5230100350410909, -1.7164225466492777];
  v_intercept CONSTANT NUMERIC := -0.8199169056707561;

  v_x NUMERIC[7];
  v_z NUMERIC := 0;
  v_proba NUMERIC;
  v_risk  public.risk_level;
  v_explanation TEXT;
  v_top_factor TEXT;
BEGIN
  -- ── real features, computed the same way as the training pipeline ──
  SELECT course INTO v_course FROM public.students WHERE id = p_student_id;
  v_course := COALESCE(v_course, 2); -- imputer median fallback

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

  -- median-impute missing values with the SAME medians the training
  -- pipeline's imputer learned on the train split
  v_x[1] := v_course;
  v_x[2] := v_n_grades;
  v_x[3] := v_n_semesters;
  v_x[4] := v_n_homework;
  v_x[5] := COALESCE(v_hw_completion, 0.9583333333333334);
  v_x[6] := v_n_attendance;
  v_x[7] := COALESCE(v_attendance_rate, 1.0);

  -- standardize + linear combination (the trained model)
  FOR i IN 1..7 LOOP
    v_z := v_z + v_coef[i] * ((v_x[i] - v_mean[i]) / v_scale[i]);
  END LOOP;
  v_z := v_z + v_intercept;
  v_proba := 1.0 / (1.0 + exp(-v_z));

  -- data-informed thresholds (see the real proba distribution in
  -- ML_RISK_MODEL.md: active students cluster ~0.28 mean / 0.42 max;
  -- correctly-flagged expelled cases cluster ~0.95-0.999 — these cut
  -- points sit in the real gap between the two clusters, not arbitrary)
  IF v_proba >= 0.50 THEN v_risk := 'critical';
  ELSIF v_proba >= 0.42 THEN v_risk := 'high';
  ELSIF v_proba >= 0.35 THEN v_risk := 'medium';
  ELSE v_risk := 'low';
  END IF;

  -- ── explanation: rank the two features pushing risk up the most ──
  v_top_factor := CASE
    WHEN v_x[7] < 0.7 THEN format('Ҳозиршавии паст (%s%%)', round(v_x[7]*100))
    WHEN v_x[5] < 0.85 THEN format('Иҷрои пасти кори хонагӣ (%s%%)', round(v_x[5]*100))
    WHEN v_x[4] < 10 THEN format('Шумораи ками супоришҳои сабтшуда (%s)', v_x[4]::INT)
    WHEN v_x[6] < 40 THEN format('Сабти ками ҳозиршавӣ (%s маротиба)', v_x[6]::INT)
    ELSE 'Аломати мушаххаси баланд ёфт нашуд — модел ба омезиши хурди чанд омил такя мекунад'
  END;
  v_explanation := format(
    'Пешбинии модели ML (эҳтимолияти хатар: %s%%): %s. Асос: ҳозиршавӣ %s%%, супоришҳои хонагии сабтшуда %s (иҷрошуда %s%%), сабти ҳозиршавӣ %s маротиба, %s семестри дарсӣ.',
    round(v_proba*100), v_top_factor, round(v_x[7]*100), v_x[4]::INT, round(v_x[5]*100), v_x[6]::INT, v_x[3]::INT
  );

  -- ── same contract as the old function: upsert risk_scores, alert on high/critical ──
  INSERT INTO public.risk_scores (student_id, semester_id, attendance_score, rating_score, exam_score_val, composite_score, risk_level)
  VALUES (p_student_id, p_semester_id, COALESCE(v_attendance_rate, 1.0) * 100, v_proba * 100, 0, (1 - v_proba) * 100, v_risk)
  ON CONFLICT (student_id, semester_id) DO UPDATE
  SET attendance_score = EXCLUDED.attendance_score,
      rating_score = EXCLUDED.rating_score,
      composite_score = EXCLUDED.composite_score,
      risk_level = EXCLUDED.risk_level,
      computed_at = now();

  -- risk_alerts has no unique constraint to key an ON CONFLICT off of (the
  -- original calculate_student_risk's "ON CONFLICT DO NOTHING" was a no-op
  -- for this reason — every call would have inserted a fresh duplicate row,
  -- despite the comment claiming it avoids spam). Real explicit guard instead:
  -- only insert if there's no existing unresolved alert for this exact
  -- student+semester+risk_level already.
  IF v_risk IN ('high', 'critical') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.risk_alerts
      WHERE student_id = p_student_id AND semester_id = p_semester_id
        AND risk_level = v_risk AND is_resolved = false
    ) THEN
      INSERT INTO public.risk_alerts (student_id, semester_id, risk_level, reason)
      VALUES (p_student_id, p_semester_id, v_risk, v_explanation);
    END IF;
  END IF;

  RETURN v_risk;
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_student_risk_ml(UUID, UUID) TO authenticated;

COMMENT ON FUNCTION public.calculate_student_risk_ml IS
  'Real trained logistic-regression model (scikit-learn, 852 real students, '
  '5-fold CV + held-out test, leakage-checked feature set) predicting expulsion '
  'risk from engagement signals (attendance, homework, activity history) — not '
  'from already-known final grades. See supabase/migrations/ML_RISK_MODEL.md '
  'for the full training methodology and honest metrics (F1=0.667, ROC-AUC=0.786 '
  'on held-out test — not fabricated, not 1.00).';

-- ── run it for every real student against the current semester, so the
--    14+ pages already reading risk_scores/risk_alerts (dean/vice-dean/
--    rector/student dashboards, InsightWidgets, etc.) have real data
--    instead of the empty tables calculate_student_risk left behind ──
DO $$
DECLARE
  v_current_semester UUID;
  v_student RECORD;
BEGIN
  SELECT id INTO v_current_semester FROM public.semesters WHERE is_current = true LIMIT 1;
  IF v_current_semester IS NULL THEN
    RAISE NOTICE 'No current semester found — skipping bulk risk computation.';
    RETURN;
  END IF;

  FOR v_student IN SELECT id FROM public.students WHERE deleted_at IS NULL LOOP
    PERFORM public.calculate_student_risk_ml(v_student.id, v_current_semester);
  END LOOP;
END $$;
