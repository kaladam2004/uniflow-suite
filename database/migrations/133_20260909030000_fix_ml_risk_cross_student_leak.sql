-- SECURITY FIX: calculate_student_risk_ml(p_student_id, p_semester_id) had
-- `GRANT EXECUTE TO authenticated` with no check that the caller is either
-- the student in question or an authorized staff member — any logged-in
-- user (including a student) could call it directly via
-- POST /rest/v1/rpc/calculate_student_risk_ml with ANY other student's real
-- UUID and receive back that student's risk_level, AND (as a SECURITY
-- DEFINER side effect, bypassing RLS) write a fresh row into risk_scores/
-- risk_alerts for them. Confirmed live during this session's security audit.
--
-- There is currently no frontend call site at all for this RPC (grep across
-- src/ finds none — it's only invoked from this migration's own one-time
-- bulk backfill), so tightening this has zero impact on any working UI flow.
--
-- Fix: add an explicit authorization check mirroring the same ownership
-- model already used for per-student staff access elsewhere in this schema
-- (profiles_select_refined, current_user_can_view_curator_group): the
-- caller must be
--   (a) the student themselves, OR
--   (b) super_admin / rector / academic_council, OR
--   (c) dean/vice_dean of that student's faculty, OR
--   (d) head_of_department of that student's department, OR
--   (e) curator of that student's group, OR
--   (f) a teacher currently teaching that student's group (via teacher_loads)
-- Anyone else gets RAISE EXCEPTION 'FORBIDDEN', same convention as every
-- other guarded RPC in this codebase (approve_schedule_version, etc.).

CREATE OR REPLACE FUNCTION public.calculate_student_risk_ml(p_student_id UUID, p_semester_id UUID)
RETURNS public.risk_level
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller              UUID := auth.uid();
  v_authorized          BOOLEAN;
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

  v_x NUMERIC[7];
  v_z NUMERIC := 0;
  v_proba NUMERIC;
  v_risk  public.risk_level;
  v_explanation TEXT;
  v_top_factor TEXT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  -- ── authorization: self, or an authorized staff relationship ──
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
    v_z := v_z + v_coef[i] * ((v_x[i] - v_mean[i]) / v_scale[i]);
  END LOOP;
  v_z := v_z + v_intercept;
  v_proba := 1.0 / (1.0 + exp(-v_z));

  IF v_proba >= 0.50 THEN v_risk := 'critical';
  ELSIF v_proba >= 0.42 THEN v_risk := 'high';
  ELSIF v_proba >= 0.35 THEN v_risk := 'medium';
  ELSE v_risk := 'low';
  END IF;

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

  INSERT INTO public.risk_scores (student_id, semester_id, attendance_score, rating_score, exam_score_val, composite_score, risk_level)
  VALUES (p_student_id, p_semester_id, COALESCE(v_attendance_rate, 1.0) * 100, v_proba * 100, 0, (1 - v_proba) * 100, v_risk)
  ON CONFLICT (student_id, semester_id) DO UPDATE
  SET attendance_score = EXCLUDED.attendance_score,
      rating_score = EXCLUDED.rating_score,
      composite_score = EXCLUDED.composite_score,
      risk_level = EXCLUDED.risk_level,
      computed_at = now();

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
  'from already-known final grades. Access restricted to the student '
  'themselves or an authorized staff relationship (super_admin/rector/'
  'academic_council, dean/vice_dean of their faculty, head_of_department of '
  'their department, curator of their group, or a teacher currently teaching '
  'their group) — fixed 2026-09-09 after a live security audit confirmed any '
  'authenticated user could otherwise call this for any other student.';
