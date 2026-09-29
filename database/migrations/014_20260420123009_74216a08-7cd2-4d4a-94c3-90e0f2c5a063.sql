-- ============================================================
-- Reconcile schema with UI expectations: add missing columns
-- and PostgREST FKs so joins like profiles!students_user_id_fkey
-- and syllabi!syllabi_teacher_id_fkey work cleanly.
-- ============================================================

-- 1) students: add denormalized stats used by profile page
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS gpa numeric(4,2),
  ADD COLUMN IF NOT EXISTS total_credits integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_credits_earned integer NOT NULL DEFAULT 0;

-- 2) FK from students.user_id -> profiles.user_id so PostgREST
--    can resolve "profiles!students_user_id_fkey" hint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_profile_fkey'
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_profile_fkey
      FOREIGN KEY (user_id)
      REFERENCES public.profiles(user_id)
      ON DELETE CASCADE
      DEFERRABLE INITIALLY DEFERRED;
  END IF;
END $$;

-- 3) teacher_loads: columns the head_of_department UI writes
ALTER TABLE public.teacher_loads
  ADD COLUMN IF NOT EXISTS hours_per_week integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS assigned_by uuid;

-- 4) homework_submissions: UI uses 'assignment_id' as alias for homework_id
ALTER TABLE public.homework_submissions
  ADD COLUMN IF NOT EXISTS assignment_id uuid;

-- back-fill + keep in sync via trigger
UPDATE public.homework_submissions
   SET assignment_id = homework_id
 WHERE assignment_id IS NULL;

CREATE OR REPLACE FUNCTION public.sync_homework_submission_ids()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.assignment_id IS NOT NULL AND NEW.homework_id IS NULL THEN
    NEW.homework_id := NEW.assignment_id;
  ELSIF NEW.homework_id IS NOT NULL AND NEW.assignment_id IS NULL THEN
    NEW.assignment_id := NEW.homework_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_hw_submission_ids ON public.homework_submissions;
CREATE TRIGGER trg_sync_hw_submission_ids
BEFORE INSERT OR UPDATE ON public.homework_submissions
FOR EACH ROW EXECUTE FUNCTION public.sync_homework_submission_ids();

-- ensure unique pair for upsert onConflict 'assignment_id,student_id'
CREATE UNIQUE INDEX IF NOT EXISTS uq_hw_sub_assignment_student
  ON public.homework_submissions(assignment_id, student_id);

-- 5) syllabi: UI references 'title' and 'teacher_id'
ALTER TABLE public.syllabi
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS teacher_id uuid;

-- back-fill teacher_id from teacher_loads
UPDATE public.syllabi s
   SET teacher_id = tl.teacher_id
  FROM public.teacher_loads tl
 WHERE tl.id = s.teacher_load_id
   AND s.teacher_id IS NULL;

-- 6) transcripts: UI uses created_by
ALTER TABLE public.transcripts
  ADD COLUMN IF NOT EXISTS created_by uuid;

-- 7) notifications: UI sets read_at
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS read_at timestamp with time zone;

-- 8) Named FKs to profiles for PostgREST hints used across the UI
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'syllabi_teacher_profile_fkey') THEN
    ALTER TABLE public.syllabi
      ADD CONSTRAINT syllabi_teacher_id_fkey
      FOREIGN KEY (teacher_id) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcements_author_id_fkey') THEN
    ALTER TABLE public.announcements
      ADD CONSTRAINT announcements_author_id_fkey
      FOREIGN KEY (author_id) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contract_status_history_changed_by_fkey') THEN
    ALTER TABLE public.contract_status_history
      ADD CONSTRAINT contract_status_history_changed_by_fkey
      FOREIGN KEY (changed_by) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rating_periods_activated_by_fkey') THEN
    ALTER TABLE public.rating_periods
      ADD CONSTRAINT rating_periods_activated_by_fkey
      FOREIGN KEY (activated_by) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rating_periods_closed_by_fkey') THEN
    ALTER TABLE public.rating_periods
      ADD CONSTRAINT rating_periods_closed_by_fkey
      FOREIGN KEY (closed_by) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transcripts_issued_by_fkey') THEN
    ALTER TABLE public.transcripts
      ADD CONSTRAINT transcripts_issued_by_fkey
      FOREIGN KEY (issued_by) REFERENCES public.profiles(user_id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'teacher_book_submissions_teacher_id_fkey') THEN
    ALTER TABLE public.teacher_book_submissions
      ADD CONSTRAINT teacher_book_submissions_teacher_id_fkey
      FOREIGN KEY (teacher_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_user_id_profile_fkey') THEN
    ALTER TABLE public.user_roles
      ADD CONSTRAINT user_roles_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'schedule_lessons_teacher_id_fkey') THEN
    ALTER TABLE public.schedule_lessons
      ADD CONSTRAINT schedule_lessons_teacher_id_fkey
      FOREIGN KEY (teacher_id) REFERENCES public.profiles(user_id) ON DELETE RESTRICT;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;