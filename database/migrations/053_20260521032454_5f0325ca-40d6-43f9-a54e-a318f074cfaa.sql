-- Add social_category enum and column for students; seed demo distribution.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'social_category') THEN
    CREATE TYPE public.social_category AS ENUM ('none', 'half_orphan', 'orphan', 'disabled');
  END IF;
END$$;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS social_category public.social_category NOT NULL DEFAULT 'none';

CREATE INDEX IF NOT EXISTS ix_students_social_category
  ON public.students (social_category)
  WHERE social_category <> 'none';

-- Seed demo distribution only if no categories assigned yet (production-safe, idempotent).
DO $$
DECLARE
  v_existing INT;
  v_ids UUID[];
BEGIN
  SELECT COUNT(*) INTO v_existing
  FROM public.students
  WHERE deleted_at IS NULL AND social_category <> 'none';

  IF v_existing > 0 THEN
    RETURN;
  END IF;

  -- Deterministic ordering by student_id_number so reseed is stable.
  SELECT array_agg(id ORDER BY student_id_number)
  INTO v_ids
  FROM public.students
  WHERE deleted_at IS NULL;

  IF array_length(v_ids, 1) < 10 THEN
    RETURN;
  END IF;

  -- 5 half-orphans
  UPDATE public.students SET social_category = 'half_orphan'
   WHERE id = ANY(v_ids[1:5]);

  -- 3 orphans
  UPDATE public.students SET social_category = 'orphan'
   WHERE id = ANY(v_ids[6:8]);

  -- 2 disabled
  UPDATE public.students SET social_category = 'disabled'
   WHERE id = ANY(v_ids[9:10]);
END$$;