-- Bug found live, 2026-09-15: /teacher/journal shows student codes
-- (S2027-00025) with no name above them for any group of meaningful size.
--
-- Root cause: profiles_select_refined (20260907070058) lets a teacher read
-- a student's profile via
--   EXISTS (SELECT 1 FROM students s JOIN teacher_loads tl
--           ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
--           WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL)
-- — correct, but teacher_loads (351 live rows) has never had an index
-- beyond its primary key and its 4-column UNIQUE(teacher_id, subject_id,
-- group_id, semester_id), whose column order doesn't help a lookup by
-- group_id (or by group_id+teacher_id together, skipping subject_id). For
-- every row TeacherJournalPage.tsx's `profiles?user_id=in.(...)` query
-- checks (~30 for a full class), Postgres re-evaluates this EXISTS with no
-- usable index on teacher_loads — confirmed live: the exact request 500s
-- with `{"code":"57014","message":"canceling statement due to statement
-- timeout"}`, and the frontend silently falls back to first_name/last_name
-- = "" for every student, only the student_id_number still renders.
--
-- Fix: the missing index. Column order (teacher_id, group_id) matches how
-- this exact policy clause filters (a constant auth.uid() joined against a
-- per-row group_id) and also speeds up every other `.eq("teacher_id", ...)`
-- query already in this codebase (TeacherJournalPage's own "tj-loads"
-- query among them).

CREATE INDEX IF NOT EXISTS idx_teacher_loads_teacher_group
  ON public.teacher_loads (teacher_id, group_id);
