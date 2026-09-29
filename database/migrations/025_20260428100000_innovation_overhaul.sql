-- ============================================================================
-- INNOVATION OVERHAUL MIGRATION
-- ============================================================================

-- 1. EXTEND GROUPS
ALTER TABLE public.groups 
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shift SMALLINT DEFAULT 1 CHECK (shift IN (1, 2));

-- 2. TEACHER AVAILABILITY
CREATE TABLE IF NOT EXISTS public.teacher_availability (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  weekday     public.weekday NOT NULL,
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  UNIQUE (teacher_id, weekday, start_time)
);
ALTER TABLE public.teacher_availability ENABLE ROW LEVEL SECURITY;

-- 3. CLASSROOM ENHANCEMENTS
ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS is_laboratory BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS specialized_subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL;

-- 4. SYLLABUS ENHANCEMENTS (Sections I-XVI)
ALTER TABLE public.syllabi
  ADD COLUMN IF NOT EXISTS section_iii_description JSONB, -- Goals, outcomes, pre-reqs
  ADD COLUMN IF NOT EXISTS section_v_content JSONB,     -- Explanation per topic
  ADD COLUMN IF NOT EXISTS section_vi_practice TEXT,
  ADD COLUMN IF NOT EXISTS section_vii_coursework TEXT,
  ADD COLUMN IF NOT EXISTS section_viii_lab TEXT,
  ADD COLUMN IF NOT EXISTS section_ix_literature JSONB,  -- Main and Additional
  ADD COLUMN IF NOT EXISTS section_x_technical TEXT,
  ADD COLUMN IF NOT EXISTS section_xi_methodology TEXT,
  ADD COLUMN IF NOT EXISTS section_xii_independent JSONB; -- SRSP/SRS

-- 5. RE-POPULATE TIME SLOTS (50 min lessons + 10 min break)
TRUNCATE public.time_slots CASCADE;
INSERT INTO public.time_slots (slot_number, start_time, end_time) VALUES
  (1, '08:00', '08:50'),
  (2, '09:00', '09:50'),
  (3, '10:00', '10:50'),
  (4, '11:00', '11:50'),
  (5, '12:00', '12:50'),
  (6, '13:00', '13:50'),
  (7, '14:00', '14:50'),
  (8, '15:00', '15:50'),
  (9, '16:00', '16:50'),
  (10, '17:00', '17:50'),
  (11, '18:00', '18:50'),
  (12, '19:00', '19:50');

-- 6. RLS FOR NEW TABLES
CREATE POLICY "teacher_availability_select" ON public.teacher_availability
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "teacher_availability_modify" ON public.teacher_availability
  FOR ALL TO authenticated
  USING (
    teacher_id = auth.uid() 
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
  );
