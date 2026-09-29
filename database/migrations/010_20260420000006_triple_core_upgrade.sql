-- ============================================================
-- SMART UMS — Triple Core Upgrade (AI, Finance, Exams)
-- ============================================================

-- 1. FINANCIAL CORE (Double-Entry Ledger)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id     UUID NOT NULL REFERENCES public.student_contracts(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('payment', 'discount', 'fine', 'storno')),
  amount          NUMERIC(12,2) NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'TJS',
  reference_number TEXT, -- Receipt or Check number
  description     TEXT,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add balance tracking to student_contracts if missing (or update logic)
ALTER TABLE public.student_contracts 
  ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_amount NUMERIC(12,2) NOT NULL DEFAULT 0;

-- Trigger to sync Ledger -> Contract Balance
CREATE OR REPLACE FUNCTION public.sync_ledger_to_contract()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.student_contracts
  SET 
    paid_amount = (
      SELECT COALESCE(SUM(amount), 0) 
      FROM public.ledger_entries 
      WHERE contract_id = COALESCE(NEW.contract_id, OLD.contract_id) 
        AND type IN ('payment', 'storno')
    ),
    balance_amount = amount - (
      SELECT COALESCE(SUM(amount), 0) 
      FROM public.ledger_entries 
      WHERE contract_id = COALESCE(NEW.contract_id, OLD.contract_id)
      -- Discounts reduce the balance required, payments reduce it via paid_amount logic
    )
  WHERE id = COALESCE(NEW.contract_id, OLD.contract_id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_sync_ledger
AFTER INSERT OR UPDATE OR DELETE ON public.ledger_entries
FOR EACH ROW EXECUTE FUNCTION public.sync_ledger_to_contract();

-- 2. SMART RISK ENGINE (AI)
-- ============================================================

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

-- 3. EXAM LIFE-CYCLE (Automated Retakes)
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_exam_result()
RETURNS TRIGGER AS $$
BEGIN
  -- If score is low, auto-create retake exam placeholder if not exists
  IF NEW.score < 50 AND NOT NEW.is_absent THEN
    -- Check if a retake exam for this subject/group already exists in same semester
    IF NOT EXISTS (
      SELECT 1 FROM public.exams e
      WHERE e.subject_id = (SELECT subject_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.group_id = (SELECT group_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.session = 'retake'
    ) THEN
      INSERT INTO public.exams (semester_id, subject_id, group_id, examiner_id, exam_date, session, notes)
      SELECT semester_id, subject_id, group_id, examiner_id, exam_date + interval '7 days', 'retake'::public.exam_session, 'Auto-generated for failed results'
      FROM public.exams WHERE id = NEW.exam_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_exam_retake
AFTER INSERT OR UPDATE ON public.exam_results
FOR EACH ROW EXECUTE FUNCTION public.handle_exam_result();
