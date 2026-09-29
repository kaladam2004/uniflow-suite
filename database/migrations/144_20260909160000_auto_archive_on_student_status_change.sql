-- Root-cause fix: registrar's "Бойгонӣ" (Archives) page reads exclusively
-- from public.archive_records, which is completely disconnected from
-- students.status — confirmed live: 89 real students already have
-- status='expelled', while archive_records has 0 rows. Every place that
-- changes a student's status (admin/StudentsPage.tsx and others, via a
-- plain dropdown) never wrote a matching archive_records row, so the
-- Archives page looked empty despite 89 real archived-worthy students
-- existing.
--
-- Fix: a trigger on public.students that automatically inserts an
-- archive_records row whenever status transitions into one of the three
-- terminal states the Archives page's own ARCHIVE_TYPE_LABELS recognizes
-- as student-driven (graduated/expelled/transferred — "documents"/"other"
-- stay manual-only entries, as they aren't student statuses). This covers
-- every future status change everywhere in the app, not just one page.
--
-- Backfill: the trigger only fires on future UPDATEs, so it cannot retroactively
-- cover the 89 students already sitting at status='expelled' today — a real
-- INSERT is added below for exactly those, using each student's own real
-- updated_at as archived_at (an honest proxy for "when this actually happened"),
-- with a note distinguishing it as a backfilled entry from a live trigger-fired one.

CREATE OR REPLACE FUNCTION public.auto_archive_on_student_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status IN ('expelled', 'graduated', 'transferred') THEN
    INSERT INTO public.archive_records (student_id, archive_type, archived_by, notes)
    VALUES (NEW.id, NEW.status::text, auth.uid(), 'Худкор сабт шуд ҳангоми тағйири status');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_students_auto_archive ON public.students;
CREATE TRIGGER trg_students_auto_archive
  AFTER UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.auto_archive_on_student_status_change();

-- One-time backfill for the 89 students already expelled before this trigger existed.
INSERT INTO public.archive_records (student_id, archive_type, archived_by, archived_at, notes)
SELECT s.id, s.status::text, NULL, s.updated_at,
       'Backfill: ин донишҷӯ пеш аз насби trigger хориҷ шуда буд — маълумот аз students.updated_at гирифта шуд'
FROM public.students s
WHERE s.status IN ('expelled', 'graduated', 'transferred')
  AND NOT EXISTS (
    SELECT 1 FROM public.archive_records ar
    WHERE ar.student_id = s.id AND ar.archive_type = s.status::text
  );
