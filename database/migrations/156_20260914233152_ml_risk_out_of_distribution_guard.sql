-- ═══════════════════════════════════════════════════════════════════════
-- Fix 1: out-of-distribution guard for the ML risk model
-- ═══════════════════════════════════════════════════════════════════════
--
-- Root cause (found live, 2026-09-14, via student1@smartums.tj / Умеда
-- Шоева): this account has 740+ all-time attendance records and 32
-- all-time homework submissions after only 2 semesters — a heavily-reused
-- demo account, not organic student behavior. The trained model (see
-- ML_RISK_MODEL.md) was fit on n_attendance_records with training mean
-- 110.4 / std 33.4 (93,162 real rows / 852 students, ~4 real semesters).
-- 740 is 18.9 standard deviations from that mean. A linear model has no
-- bound on extrapolation: standardizing and multiplying that one feature
-- by its coefficient alone contributes +9.86 to z, saturating the sigmoid
-- to ~99% regardless of every other (healthy) signal — attendance RATE
-- 91%, homework completion 91%.
--
-- Rescoping n_attendance/attendance_rate to only the current semester was
-- considered and rejected: verified live that it flips this exact case to
-- a 0% probability instead, because n_homework (32, also an all-time count
-- per ML_RISK_MODEL.md §2's documented feature set) is independently 5.1
-- standard deviations out too. The model's coefficients were fit on
-- all-time counts; changing what a feature means at inference time without
-- retraining just trades one kind of nonsense for another.
--
-- Fix: after computing every feature's z-score (already done for the
-- linear combination), track the largest |z-score| seen. If it exceeds
-- OOD_Z_THRESHOLD, the input is somewhere the training data never went —
-- don't report a specific ML probability for it. Fall back to the same
-- plain-threshold factors already used for v_top_factor (attendance<70%,
-- homework completion<85%, homework count<10, attendance count<40), which
-- degrade gracefully to "no real risk" for a student who is actually fine,
-- instead of a saturated, misleading percentage.
--
-- ═══════════════════════════════════════════════════════════════════════
-- Fix 2: the daily recompute cron has been silently dead since 2026-09-09
-- ═══════════════════════════════════════════════════════════════════════
--
-- Found while fixing #1: max(risk_scores.computed_at) across every row is
-- 2026-09-09T11:55 — five days of silence as of this migration, despite
-- ml-risk-daily-recompute being scheduled for 02:00 UTC nightly since
-- 20260909090000. Cause: calculate_student_risk_ml() gained an auth.uid()
-- ownership check the same day (20260909030000, a real fix for a real
-- privilege-escalation bug) — but pg_cron jobs run with no PostgREST
-- request context, so auth.uid() is NULL there too, same as any other
-- non-HTTP caller. `IF v_caller IS NULL THEN RAISE EXCEPTION` fires on the
-- very first student every night, and pg_cron just records the job-run
-- failure in cron.job_run_details — nowhere anyone was watching.
--
-- Fix: split the function. _calculate_student_risk_ml_core() holds all the
-- actual feature/model/write logic with no auth check, is not granted to
-- `authenticated`, and is meant only for trusted server-side callers
-- (the cron job, this migration's backfill). calculate_student_risk_ml()
-- keeps its per-caller authorization check exactly as-is and, once it
-- passes, just delegates to the core function — its behavior for the one
-- real frontend/PostgREST call path is unchanged.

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

-- Not granted to `authenticated` — this is a trusted-caller-only helper.
-- The only intended callers are calculate_student_risk_ml() below (after
-- it has already checked who's asking) and server-side maintenance jobs
-- (the cron job, this migration's backfill) that iterate every student by
-- design rather than answering "can THIS caller see THIS student".
REVOKE ALL ON FUNCTION public._calculate_student_risk_ml_core(UUID, UUID) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public._calculate_student_risk_ml_core IS
  'Feature computation + trained logistic-regression model + out-of-'
  'distribution guard for student risk scoring. No caller authorization — '
  'not exposed to PostgREST. See calculate_student_risk_ml() for the '
  'public, per-caller-authorized entry point, and '
  '20260914233152_ml_risk_out_of_distribution_guard.sql for why this split '
  'exists (the daily cron has no auth.uid() to check).';

-- ── public entry point: same authorization as before, now delegates ──
CREATE OR REPLACE FUNCTION public.calculate_student_risk_ml(p_student_id UUID, p_semester_id UUID)
RETURNS public.risk_level
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller      UUID := auth.uid();
  v_authorized  BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = p_student_id AND s.user_id = v_caller AND s.deleted_at IS NULL)
    OR public.has_any_role(v_caller, ARRAY['super_admin','rector','academic_council']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role]) AND ur.faculty_id = s.faculty_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role AND ur.department_id = s.department_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = v_caller AND ur.revoked_at IS NULL
       AND ur.role = 'curator'::public.app_role AND ur.group_id = s.group_id
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = v_caller
      WHERE s.id = p_student_id AND s.deleted_at IS NULL
    )
  INTO v_authorized;

  IF NOT v_authorized THEN
    RAISE EXCEPTION 'FORBIDDEN: шумо ҳуқуқи дидани хатари ин донишҷӯро надоред';
  END IF;

  RETURN public._calculate_student_risk_ml_core(p_student_id, p_semester_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_student_risk_ml(UUID, UUID) TO authenticated;

COMMENT ON FUNCTION public.calculate_student_risk_ml IS
  'Real trained logistic-regression model (scikit-learn, 852 real students, '
  '5-fold CV + held-out test, leakage-checked feature set) predicting expulsion '
  'risk from engagement signals (attendance, homework, activity history) — not '
  'from already-known final grades. Access restricted to the student '
  'themselves or an authorized staff relationship (super_admin/rector/'
  'academic_council, dean/vice_dean of their faculty, head_of_department of '
  'their department, curator of their group, or a teacher currently teaching '
  'their group) — fixed 2026-09-09 after a live security audit confirmed any '
  'authenticated user could otherwise call this for any other student. '
  'Delegates the actual scoring to _calculate_student_risk_ml_core() as of '
  '2026-09-14, so the daily cron (which has no caller to authorize) can '
  'call that core function directly instead of needing this wrapper.';

-- ── fix the daily cron to call the no-auth core function ──
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ml-risk-daily-recompute') THEN
    PERFORM cron.unschedule('ml-risk-daily-recompute');
  END IF;
END $$;

SELECT cron.schedule(
  'ml-risk-daily-recompute',
  '0 2 * * *',
  $cron$
  DO $do$
  DECLARE
    v_current_semester UUID;
    v_student RECORD;
  BEGIN
    SELECT id INTO v_current_semester FROM public.semesters WHERE is_current = true LIMIT 1;
    IF v_current_semester IS NULL THEN
      RETURN;
    END IF;
    FOR v_student IN SELECT id FROM public.students WHERE status = 'active' AND deleted_at IS NULL LOOP
      PERFORM public._calculate_student_risk_ml_core(v_student.id, v_current_semester);
    END LOOP;
  END;
  $do$;
  $cron$
);

-- ── recompute now for every student with an existing risk_scores row, so
--    both fixes take effect immediately instead of waiting for 02:00 UTC ──
DO $$
DECLARE
  v_current_semester UUID;
  r RECORD;
BEGIN
  SELECT id INTO v_current_semester FROM public.semesters WHERE is_current = true LIMIT 1;
  IF v_current_semester IS NOT NULL THEN
    FOR r IN SELECT id FROM public.students WHERE status = 'active' AND deleted_at IS NULL LOOP
      PERFORM public._calculate_student_risk_ml_core(r.id, v_current_semester);
    END LOOP;
  END IF;
END $$;
