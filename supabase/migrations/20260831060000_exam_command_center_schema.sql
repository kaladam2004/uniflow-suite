-- ============================================================================
-- EXAM COMMAND CENTER: exam_proctors, exam_protocols, conflict detection
--
-- Rebuilds the Exam Manager module's data foundation. The prior frontend
-- (ExamSessionsPage, ExamSchedulePage, ExamRetakesPage, ExamOralEntryPage,
-- ExamProctorsPage, ExamExportsPage, ExamManagerDashboard) queried/wrote
-- columns (title, start_time, end_time, location, max_score, deleted_at)
-- that were never part of the real `exams`/`exam_results` schema — every
-- affected query threw "column does not exist". This migration adds the
-- real missing pieces instead: a proctor/commission-member assignment
-- table, a per-exam protocol record, and server-side conflict detection
-- for classroom/examiner double-booking (no btree_gist extension needed —
-- an explicit tstzrange overlap check in a BEFORE trigger is sufficient
-- and this DB has no existing gist-index precedent to build on).
--
-- Idempotent: safe to paste twice.
-- ============================================================================

-- ---------- exam_proctors: per-exam proctor/chair/secretary assignment ----------
CREATE TABLE IF NOT EXISTS public.exam_proctors (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id      UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  teacher_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'proctor' CHECK (role IN ('proctor','chair','secretary')),
  assigned_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(exam_id, teacher_id)
);
ALTER TABLE public.exam_proctors ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS ix_ep_exam ON public.exam_proctors(exam_id);
CREATE INDEX IF NOT EXISTS ix_ep_teacher ON public.exam_proctors(teacher_id);

DROP TRIGGER IF EXISTS trg_ep_updated ON public.exam_proctors;
CREATE TRIGGER trg_ep_updated BEFORE UPDATE ON public.exam_proctors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "ep_select" ON public.exam_proctors;
CREATE POLICY "ep_select" ON public.exam_proctors FOR SELECT TO authenticated
  USING (true); -- mirrors ex_select: exam roster/assignment metadata is visible to all authenticated users

DROP POLICY IF EXISTS "ep_modify" ON public.exam_proctors;
CREATE POLICY "ep_modify" ON public.exam_proctors FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]));

-- ---------- exam_protocols: one signed-document record per exam ----------
CREATE TABLE IF NOT EXISTS public.exam_protocols (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id         UUID NOT NULL UNIQUE REFERENCES public.exams(id) ON DELETE CASCADE,
  protocol_number TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','generated','signed','archived')),
  generated_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  generated_at    TIMESTAMPTZ,
  signed_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  signed_at       TIMESTAMPTZ,
  file_url        TEXT, -- intentionally unpopulated in v1: protocol PDFs are generated
                         -- client-side on demand (exportDocumentPdf / jsPDF .save()),
                         -- this codebase has no Storage-upload step for that flow yet.
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.exam_protocols ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_eprot_updated ON public.exam_protocols;
CREATE TRIGGER trg_eprot_updated BEFORE UPDATE ON public.exam_protocols
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "eprot_select" ON public.exam_protocols;
CREATE POLICY "eprot_select" ON public.exam_protocols FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "eprot_modify" ON public.exam_protocols;
CREATE POLICY "eprot_modify" ON public.exam_protocols FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]));

-- ---------- indexes to support conflict lookups (no btree_gist needed) ----------
CREATE INDEX IF NOT EXISTS ix_exams_classroom_date ON public.exams(classroom_id, exam_date) WHERE classroom_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_exams_examiner_date ON public.exams(examiner_id, exam_date);

-- ---------- conflict detection on exams (classroom + examiner double-booking) ----------
-- Hard-rejects only on TOP-LEVEL (human-initiated) writes. pg_trigger_depth() > 1
-- means this INSERT/UPDATE is a side-effect of another trigger (currently: the
-- retake-automation trigger on exam_results) — those rows must NOT be blocked,
-- or a completely unrelated scheduling conflict 7 days in the future would abort
-- the transaction that was just trying to save a student's score.
CREATE OR REPLACE FUNCTION public.check_exam_conflicts()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_conflict RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF NEW.classroom_id IS NOT NULL THEN
    SELECT e.id, e.exam_date, e.duration_minutes INTO v_conflict
    FROM public.exams e
    WHERE e.classroom_id = NEW.classroom_id
      AND e.id <> NEW.id
      AND e.status <> 'archived'
      AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
          && tstzrange(NEW.exam_date, NEW.exam_date + make_interval(mins => NEW.duration_minutes))
    LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Толор дар ин вақт аллакай банд аст (имтиҳони % ба % — %)',
        v_conflict.id, v_conflict.exam_date, v_conflict.duration_minutes
        USING ERRCODE = '23P01';
    END IF;
  END IF;

  SELECT e.id, e.exam_date, e.duration_minutes INTO v_conflict
  FROM public.exams e
  WHERE e.examiner_id = NEW.examiner_id
    AND e.id <> NEW.id
    AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(NEW.exam_date, NEW.exam_date + make_interval(mins => NEW.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Имтиҳонсанҷ дар ин вақт аллакай дар имтиҳони дигар банд аст (имтиҳони % ба % — %)',
      v_conflict.id, v_conflict.exam_date, v_conflict.duration_minutes
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_exams_conflict_check ON public.exams;
CREATE TRIGGER trg_exams_conflict_check
  BEFORE INSERT OR UPDATE OF classroom_id, examiner_id, exam_date, duration_minutes, status
  ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.check_exam_conflicts();

-- ---------- conflict detection on exam_proctors ----------
-- Checks the assignee isn't already double-booked: as another exam's examiner,
-- or as a proctor on another overlapping exam.
CREATE OR REPLACE FUNCTION public.check_proctor_conflicts()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_this RECORD;
  v_conflict RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  SELECT exam_date, duration_minutes INTO v_this FROM public.exams WHERE id = NEW.exam_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  SELECT e.id INTO v_conflict
  FROM public.exams e
  WHERE e.examiner_id = NEW.teacher_id
    AND e.id <> NEW.exam_id
    AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(v_this.exam_date, v_this.exam_date + make_interval(mins => v_this.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Ин омӯзгор дар ин вақт ҳамчун имтиҳонсанҷи имтиҳони дигар банд аст (%)', v_conflict.id
      USING ERRCODE = '23P01';
  END IF;

  SELECT ep.id INTO v_conflict
  FROM public.exam_proctors ep
  JOIN public.exams e ON e.id = ep.exam_id
  WHERE ep.teacher_id = NEW.teacher_id
    AND ep.id <> NEW.id
    AND e.status <> 'archived'
    AND tstzrange(e.exam_date, e.exam_date + make_interval(mins => e.duration_minutes))
        && tstzrange(v_this.exam_date, v_this.exam_date + make_interval(mins => v_this.duration_minutes))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Ин омӯзгор дар ин вақт аллакай ба ҳайси назоратчӣ дар имтиҳони дигар таъин шудааст (%)', v_conflict.id
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ep_conflict_check ON public.exam_proctors;
CREATE TRIGGER trg_ep_conflict_check
  BEFORE INSERT OR UPDATE OF teacher_id, exam_id
  ON public.exam_proctors
  FOR EACH ROW EXECUTE FUNCTION public.check_proctor_conflicts();

-- ---------- bonus correctness fix: retake auto-creation ignored semester_id ----------
-- Pure fix, zero behavior removed: without the semester_id filter, a subject+group
-- that ever had ANY retake1 exam in ANY past semester would never again
-- auto-generate a retake1 for a later semester's failing result.
CREATE OR REPLACE FUNCTION public.handle_exam_result()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_semester_id UUID;
BEGIN
  IF NEW.score < 50 AND NOT NEW.is_absent THEN
    SELECT semester_id INTO v_semester_id FROM public.exams WHERE id = NEW.exam_id;
    IF NOT EXISTS (
      SELECT 1
      FROM public.exams e
      WHERE e.subject_id = (SELECT subject_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.group_id = (SELECT group_id FROM public.exams WHERE id = NEW.exam_id)
        AND e.semester_id = v_semester_id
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
