-- ============================================================
-- SMART UMS — Final Completion Migration
-- GPA, Orders Side-effects, and Grade Protection
-- ============================================================

-- 1. GPA Calculation Logic
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS gpa NUMERIC(3,2) DEFAULT 0.00;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS total_credits NUMERIC(5,1) DEFAULT 0.0;

-- Function to convert 100-point score to 4.0 scale point
CREATE OR REPLACE FUNCTION public.score_to_point(score NUMERIC)
RETURNS NUMERIC AS $$
BEGIN
  IF score >= 90 THEN RETURN 4.0;
  ELSIF score >= 80 THEN RETURN 3.0;
  ELSIF score >= 70 THEN RETURN 2.0;
  ELSIF score >= 60 THEN RETURN 1.0;
  ELSE RETURN 0.0;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to calculate and update student GPA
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

-- 2. Official Orders Side-effects
-- When an order is 'executed', update student status accordingly
CREATE OR REPLACE FUNCTION public.handle_student_order_execution()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'executed' AND (OLD.status IS NULL OR OLD.status <> 'executed') THEN
    IF NEW.type = 'admission' THEN
      UPDATE public.students SET status = 'active' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'expulsion' THEN
      UPDATE public.students SET status = 'expelled' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'graduation' THEN
      UPDATE public.students SET status = 'graduated' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'academic_leave' THEN
      UPDATE public.students SET status = 'on_leave' WHERE id = NEW.student_id;
    ELSIF NEW.type = 'transfer' THEN
      -- Transfer logic might involve group changes if specified in notes or JSON
      NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_student_order_execution ON public.student_orders;
CREATE TRIGGER trg_student_order_execution
  AFTER UPDATE OF status ON public.student_orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_student_order_execution();

-- 3. Grade Protection (Rule 3.3)
-- Block changes to finalized grades unless recalculated_by is set (privileged action)
CREATE OR REPLACE FUNCTION public.protect_finalized_grades()
RETURNS TRIGGER AS $$
BEGIN
  -- If final score already exists and not being changed by a recalculation process
  IF OLD.final_score IS NOT NULL AND NEW.final_score <> OLD.final_score THEN
    IF NEW.recalculated_by IS NULL OR NEW.recalculated_at = OLD.recalculated_at THEN
      RAISE EXCEPTION 'Манипулятсия бо баҳои ниҳоӣ мамнӯъ аст. Танҳо ислоҳи расмӣ иҷозат дода мешавад.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_final_grades ON public.final_results;
CREATE TRIGGER trg_protect_final_grades
  BEFORE UPDATE OF final_score ON public.final_results
  FOR EACH ROW EXECUTE FUNCTION public.protect_finalized_grades();
