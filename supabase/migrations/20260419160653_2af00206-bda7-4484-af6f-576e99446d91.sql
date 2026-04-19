
-- ============================================================================
-- PHASE 1: ORGANIZATION
-- ============================================================================

-- ENUMs
CREATE TYPE public.study_form AS ENUM ('full_time', 'part_time', 'evening', 'distance');
CREATE TYPE public.funding_type AS ENUM ('budget', 'contract', 'grant');
CREATE TYPE public.student_status AS ENUM ('active', 'academic_leave', 'expelled', 'graduated', 'transferred');
CREATE TYPE public.classroom_type AS ENUM ('lecture', 'seminar', 'laboratory', 'computer', 'sport', 'other');
CREATE TYPE public.semester_type AS ENUM ('autumn', 'spring', 'summer');
CREATE TYPE public.exam_type AS ENUM ('exam', 'differentiated_credit', 'credit', 'coursework');
CREATE TYPE public.curriculum_status AS ENUM ('draft', 'approved', 'archived');
CREATE TYPE public.weekday AS ENUM ('mon', 'tue', 'wed', 'thu', 'fri', 'sat');
CREATE TYPE public.week_type AS ENUM ('weekly', 'odd', 'even');
CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
CREATE TYPE public.grade_kind AS ENUM ('oral', 'written', 'homework', 'control', 'lab', 'srs');
CREATE TYPE public.rating_kind AS ENUM ('R1', 'R2');
CREATE TYPE public.exam_session AS ENUM ('regular', 'retake1', 'retake2', 'commission');

-- ============================================================================
-- CLASSROOMS
-- ============================================================================
CREATE TABLE public.classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building TEXT NOT NULL,
  number TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 30 CHECK (capacity > 0),
  type public.classroom_type NOT NULL DEFAULT 'lecture',
  faculty_id UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(building, number)
);
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "classrooms_select_authenticated" ON public.classrooms
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL OR current_user_is_super_admin());
CREATE POLICY "classrooms_admin_all" ON public.classrooms
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]));

CREATE TRIGGER trg_classrooms_updated BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- ACADEMIC YEARS
-- ============================================================================
CREATE TABLE public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, -- '2025-2026'
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date > start_date)
);
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academic_years_select_all" ON public.academic_years
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "academic_years_admin_all" ON public.academic_years
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE TRIGGER trg_ay_updated BEFORE UPDATE ON public.academic_years
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Only one current academic year
CREATE UNIQUE INDEX ix_academic_years_one_current ON public.academic_years (is_current) WHERE is_current = true;

-- ============================================================================
-- SEMESTERS
-- ============================================================================
CREATE TABLE public.semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  type public.semester_type NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  r1_start DATE,
  r1_end DATE,
  r2_start DATE,
  r2_end DATE,
  exam_start DATE,
  exam_end DATE,
  is_current BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(academic_year_id, type),
  CHECK (end_date > start_date)
);
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "semesters_select_all" ON public.semesters
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "semesters_admin_all" ON public.semesters
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE TRIGGER trg_sem_updated BEFORE UPDATE ON public.semesters
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE UNIQUE INDEX ix_semesters_one_current ON public.semesters (is_current) WHERE is_current = true;

-- ============================================================================
-- STUDENTS (extends profiles with academic info)
-- ============================================================================
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  student_id_number TEXT NOT NULL UNIQUE, -- студенческий билет
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE RESTRICT,
  faculty_id UUID NOT NULL REFERENCES public.faculties(id) ON DELETE RESTRICT,
  course SMALLINT NOT NULL CHECK (course BETWEEN 1 AND 6),
  study_form public.study_form NOT NULL DEFAULT 'full_time',
  funding_type public.funding_type NOT NULL DEFAULT 'budget',
  admission_year SMALLINT NOT NULL,
  status public.student_status NOT NULL DEFAULT 'active',
  birth_date DATE,
  passport_number TEXT,
  citizenship TEXT DEFAULT 'TJ',
  address TEXT,
  notes TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Helper: is user a teacher/curator/dean of given faculty/group
CREATE OR REPLACE FUNCTION public.user_can_view_student(_student_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = _student_id AND s.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      WHERE s.id = _student_id
        AND (
          (ur.role IN ('rector','academic_council','registrar'))
          OR (ur.role IN ('dean','vice_dean') AND ur.faculty_id = s.faculty_id)
          OR (ur.role IN ('curator','teacher','head_of_department') AND ur.faculty_id = s.faculty_id)
        )
    );
$$;

CREATE POLICY "students_select" ON public.students
  FOR SELECT TO authenticated
  USING (user_can_view_student(id));
CREATE POLICY "students_modify" ON public.students
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean']::app_role[]));

CREATE TRIGGER trg_students_updated BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ix_students_group ON public.students(group_id);
CREATE INDEX ix_students_faculty ON public.students(faculty_id);
CREATE INDEX ix_students_user ON public.students(user_id);

-- ============================================================================
-- PHASE 2: CURRICULUM
-- ============================================================================

CREATE TABLE public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_tg TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  description TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subjects_select" ON public.subjects
  FOR SELECT TO authenticated USING (deleted_at IS NULL OR current_user_is_super_admin());
CREATE POLICY "subjects_modify" ON public.subjects
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','head_of_department']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','head_of_department']::app_role[]));

CREATE TRIGGER trg_subjects_updated BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Curriculum plans
CREATE TABLE public.curriculum_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES public.faculties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  course SMALLINT NOT NULL CHECK (course BETWEEN 1 AND 6),
  study_form public.study_form NOT NULL DEFAULT 'full_time',
  admission_year SMALLINT NOT NULL,
  total_credits INTEGER NOT NULL DEFAULT 0,
  status public.curriculum_status NOT NULL DEFAULT 'draft',
  approved_at TIMESTAMPTZ,
  approved_by UUID,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.curriculum_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cp_select" ON public.curriculum_plans
  FOR SELECT TO authenticated USING (deleted_at IS NULL OR current_user_is_super_admin());
CREATE POLICY "cp_modify" ON public.curriculum_plans
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean']::app_role[]));

CREATE TRIGGER trg_cp_updated BEFORE UPDATE ON public.curriculum_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Curriculum subjects (subjects within a plan)
CREATE TABLE public.curriculum_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_plan_id UUID NOT NULL REFERENCES public.curriculum_plans(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  semester_number SMALLINT NOT NULL CHECK (semester_number BETWEEN 1 AND 12),
  credits NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (credits >= 0),
  lecture_hours INTEGER NOT NULL DEFAULT 0,
  seminar_hours INTEGER NOT NULL DEFAULT 0,
  lab_hours INTEGER NOT NULL DEFAULT 0,
  srs_hours INTEGER NOT NULL DEFAULT 0,
  total_hours INTEGER GENERATED ALWAYS AS (lecture_hours + seminar_hours + lab_hours + srs_hours) STORED,
  weeks INTEGER NOT NULL DEFAULT 18,
  exam_type public.exam_type NOT NULL DEFAULT 'exam',
  is_elective BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(curriculum_plan_id, subject_id, semester_number)
);
ALTER TABLE public.curriculum_subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cs_select" ON public.curriculum_subjects
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "cs_modify" ON public.curriculum_subjects
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean']::app_role[]));

CREATE TRIGGER trg_cs_updated BEFORE UPDATE ON public.curriculum_subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- PHASE 3: SCHEDULE
-- ============================================================================

-- Teacher loads (распределение нагрузки)
CREATE TABLE public.teacher_loads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL, -- profiles.user_id
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  lecture_hours INTEGER NOT NULL DEFAULT 0,
  seminar_hours INTEGER NOT NULL DEFAULT 0,
  lab_hours INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(teacher_id, subject_id, group_id, semester_id)
);
ALTER TABLE public.teacher_loads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tl_select" ON public.teacher_loads
  FOR SELECT TO authenticated USING (
    teacher_id = auth.uid()
    OR has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department','registrar']::app_role[])
  );
CREATE POLICY "tl_modify" ON public.teacher_loads
  FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[]));

CREATE TRIGGER trg_tl_updated BEFORE UPDATE ON public.teacher_loads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Time slots (пары)
CREATE TABLE public.time_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_number SMALLINT NOT NULL UNIQUE CHECK (slot_number BETWEEN 1 AND 10),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CHECK (end_time > start_time)
);
ALTER TABLE public.time_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ts_select" ON public.time_slots FOR SELECT TO authenticated USING (true);
CREATE POLICY "ts_modify" ON public.time_slots FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

-- Default time slots
INSERT INTO public.time_slots (slot_number, start_time, end_time) VALUES
  (1, '08:00', '09:30'), (2, '09:40', '11:10'), (3, '11:20', '12:50'),
  (4, '13:30', '15:00'), (5, '15:10', '16:40'), (6, '16:50', '18:20'),
  (7, '18:30', '20:00');

-- Schedule lessons (расписание)
CREATE TABLE public.schedule_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  teacher_id UUID NOT NULL,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  time_slot_id UUID NOT NULL REFERENCES public.time_slots(id) ON DELETE RESTRICT,
  weekday public.weekday NOT NULL,
  week_type public.week_type NOT NULL DEFAULT 'weekly',
  lesson_kind TEXT NOT NULL DEFAULT 'lecture' CHECK (lesson_kind IN ('lecture','seminar','lab','consultation')),
  subgroup SMALLINT, -- NULL = whole group, 1 or 2 = subgroup
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.schedule_lessons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sl_select" ON public.schedule_lessons FOR SELECT TO authenticated USING (true);
CREATE POLICY "sl_modify" ON public.schedule_lessons FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','registrar']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','registrar']::app_role[]));

CREATE TRIGGER trg_sl_updated BEFORE UPDATE ON public.schedule_lessons
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Conflict prevention: same group/teacher/classroom can't have 2 lessons in same slot+weekday+week_type
CREATE UNIQUE INDEX ix_sl_no_group_conflict ON public.schedule_lessons
  (semester_id, group_id, weekday, time_slot_id, week_type)
  WHERE subgroup IS NULL;
CREATE UNIQUE INDEX ix_sl_no_teacher_conflict ON public.schedule_lessons
  (semester_id, teacher_id, weekday, time_slot_id, week_type);
CREATE UNIQUE INDEX ix_sl_no_classroom_conflict ON public.schedule_lessons
  (semester_id, classroom_id, weekday, time_slot_id, week_type)
  WHERE classroom_id IS NOT NULL;

CREATE INDEX ix_sl_group ON public.schedule_lessons(group_id);
CREATE INDEX ix_sl_teacher ON public.schedule_lessons(teacher_id);

-- ============================================================================
-- PHASE 4: JOURNAL
-- ============================================================================

-- Lesson instances (фактические занятия по дате)
CREATE TABLE public.lesson_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_lesson_id UUID NOT NULL REFERENCES public.schedule_lessons(id) ON DELETE CASCADE,
  lesson_date DATE NOT NULL,
  topic TEXT,
  is_held BOOLEAN NOT NULL DEFAULT true,
  cancelled_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(schedule_lesson_id, lesson_date)
);
ALTER TABLE public.lesson_instances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "li_select" ON public.lesson_instances FOR SELECT TO authenticated USING (true);
CREATE POLICY "li_modify" ON public.lesson_instances FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.schedule_lessons sl WHERE sl.id = schedule_lesson_id AND sl.teacher_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.schedule_lessons sl WHERE sl.id = schedule_lesson_id AND sl.teacher_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  );

CREATE TRIGGER trg_li_updated BEFORE UPDATE ON public.lesson_instances
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ix_li_date ON public.lesson_instances(lesson_date);

-- Attendance
CREATE TABLE public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_instance_id UUID NOT NULL REFERENCES public.lesson_instances(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status public.attendance_status NOT NULL DEFAULT 'present',
  notes TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(lesson_instance_id, student_id)
);
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "att_select" ON public.attendance FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
  OR EXISTS (
    SELECT 1 FROM public.lesson_instances li
    JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
    WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
  )
);
CREATE POLICY "att_modify" ON public.attendance FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.lesson_instances li
      JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
      WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
    )
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator']::app_role[])
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lesson_instances li
      JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
      WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
    )
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator']::app_role[])
  );

CREATE TRIGGER trg_att_updated BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ix_att_student ON public.attendance(student_id);

-- Current grades
CREATE TABLE public.current_grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_instance_id UUID NOT NULL REFERENCES public.lesson_instances(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  grade NUMERIC(5,2) NOT NULL CHECK (grade BETWEEN 0 AND 100),
  kind public.grade_kind NOT NULL DEFAULT 'oral',
  weight NUMERIC(3,2) NOT NULL DEFAULT 1.0 CHECK (weight > 0),
  notes TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.current_grades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cg_select" ON public.current_grades FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
  OR EXISTS (
    SELECT 1 FROM public.lesson_instances li
    JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
    WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
  )
);
CREATE POLICY "cg_modify" ON public.current_grades FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.lesson_instances li
      JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
      WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
    )
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lesson_instances li
      JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
      WHERE li.id = lesson_instance_id AND sl.teacher_id = auth.uid()
    )
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  );

CREATE TRIGGER trg_cg_updated BEFORE UPDATE ON public.current_grades
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ix_cg_student ON public.current_grades(student_id);

-- ============================================================================
-- PHASE 5: RATING
-- ============================================================================

CREATE TABLE public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  teacher_id UUID,
  kind public.rating_kind NOT NULL,
  score NUMERIC(5,2) NOT NULL CHECK (score BETWEEN 0 AND 100),
  is_locked BOOLEAN NOT NULL DEFAULT false,
  locked_at TIMESTAMPTZ,
  locked_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, subject_id, semester_id, kind)
);
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rt_select" ON public.ratings FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
  OR teacher_id = auth.uid()
);
CREATE POLICY "rt_modify" ON public.ratings FOR ALL TO authenticated
  USING (
    teacher_id = auth.uid()
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  )
  WITH CHECK (
    teacher_id = auth.uid()
    OR has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[])
  );

CREATE TRIGGER trg_rt_updated BEFORE UPDATE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ix_rt_student ON public.ratings(student_id);
CREATE INDEX ix_rt_semester ON public.ratings(semester_id);

-- ============================================================================
-- PHASE 6: EXAMS + FINAL RESULT
-- ============================================================================

CREATE TABLE public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  examiner_id UUID NOT NULL,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  exam_date TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 90,
  session public.exam_session NOT NULL DEFAULT 'regular',
  is_published BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(semester_id, subject_id, group_id, session)
);
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ex_select" ON public.exams FOR SELECT TO authenticated USING (true);
CREATE POLICY "ex_modify" ON public.exams FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean','registrar']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean','registrar']::app_role[]));

CREATE TRIGGER trg_ex_updated BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Exam results
CREATE TABLE public.exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  score NUMERIC(5,2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  is_absent BOOLEAN NOT NULL DEFAULT false,
  absent_reason TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  locked_at TIMESTAMPTZ,
  locked_by UUID,
  recorded_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(exam_id, student_id)
);
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "er_select" ON public.exam_results FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
  OR EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
);
CREATE POLICY "er_modify" ON public.exam_results FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[])
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.examiner_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[])
  );

CREATE TRIGGER trg_er_updated BEFORE UPDATE ON public.exam_results
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Final results (computed automatically)
CREATE TABLE public.final_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  r1_score NUMERIC(5,2),
  r2_score NUMERIC(5,2),
  exam_score NUMERIC(5,2),
  final_score NUMERIC(5,2),
  letter_grade TEXT,
  is_passed BOOLEAN,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, subject_id, semester_id)
);
ALTER TABLE public.final_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fr_select" ON public.final_results FOR SELECT TO authenticated USING (
  user_can_view_student(student_id)
);
CREATE POLICY "fr_modify" ON public.final_results FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','exam_manager','dean','vice_dean']::app_role[]));

CREATE TRIGGER trg_fr_updated BEFORE UPDATE ON public.final_results
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- FORMULA: ((R1+R2)/4 - 1) + (E/2 + 1)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.compute_letter_grade(_score NUMERIC)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 'A'
    WHEN _score >= 76 THEN 'B'
    WHEN _score >= 70 THEN 'C'
    WHEN _score >= 50 THEN 'D'
    ELSE 'F'
  END;
$$;

CREATE OR REPLACE FUNCTION public.recompute_final_result(
  _student_id UUID, _subject_id UUID, _semester_id UUID
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_r1 NUMERIC; v_r2 NUMERIC; v_exam NUMERIC; v_final NUMERIC; v_letter TEXT;
BEGIN
  SELECT score INTO v_r1 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id AND semester_id = _semester_id AND kind = 'R1';
  SELECT score INTO v_r2 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id AND semester_id = _semester_id AND kind = 'R2';
  SELECT er.score INTO v_exam
    FROM public.exam_results er
    JOIN public.exams e ON e.id = er.exam_id
   WHERE er.student_id = _student_id AND e.subject_id = _subject_id AND e.semester_id = _semester_id
     AND e.session = 'regular' AND er.is_absent = false
   ORDER BY er.created_at DESC LIMIT 1;

  IF v_r1 IS NOT NULL AND v_r2 IS NOT NULL AND v_exam IS NOT NULL THEN
    -- ((R1 + R2) / 4 - 1) + (E / 2 + 1)
    v_final := ROUND( ((v_r1 + v_r2) / 4.0 - 1) + (v_exam / 2.0 + 1), 2);
    IF v_final < 0 THEN v_final := 0; END IF;
    IF v_final > 100 THEN v_final := 100; END IF;
    v_letter := public.compute_letter_grade(v_final);
  ELSE
    v_final := NULL; v_letter := NULL;
  END IF;

  INSERT INTO public.final_results (
    student_id, subject_id, semester_id, r1_score, r2_score, exam_score, final_score, letter_grade, is_passed, computed_at
  ) VALUES (
    _student_id, _subject_id, _semester_id, v_r1, v_r2, v_exam, v_final, v_letter,
    CASE WHEN v_final IS NULL THEN NULL ELSE v_final >= 50 END,
    now()
  )
  ON CONFLICT (student_id, subject_id, semester_id) DO UPDATE SET
    r1_score = EXCLUDED.r1_score,
    r2_score = EXCLUDED.r2_score,
    exam_score = EXCLUDED.exam_score,
    final_score = EXCLUDED.final_score,
    letter_grade = EXCLUDED.letter_grade,
    is_passed = EXCLUDED.is_passed,
    computed_at = now();
END;
$$;

-- Trigger: recompute on rating change
CREATE OR REPLACE FUNCTION public.trg_rating_recompute()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recompute_final_result(OLD.student_id, OLD.subject_id, OLD.semester_id);
    RETURN OLD;
  ELSE
    PERFORM public.recompute_final_result(NEW.student_id, NEW.subject_id, NEW.semester_id);
    RETURN NEW;
  END IF;
END;$$;

CREATE TRIGGER trg_rating_after AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.trg_rating_recompute();

-- Trigger: recompute on exam_result change
CREATE OR REPLACE FUNCTION public.trg_exam_result_recompute()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_subject UUID; v_semester UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT subject_id, semester_id INTO v_subject, v_semester FROM public.exams WHERE id = OLD.exam_id;
    IF v_subject IS NOT NULL THEN
      PERFORM public.recompute_final_result(OLD.student_id, v_subject, v_semester);
    END IF;
    RETURN OLD;
  ELSE
    SELECT subject_id, semester_id INTO v_subject, v_semester FROM public.exams WHERE id = NEW.exam_id;
    PERFORM public.recompute_final_result(NEW.student_id, v_subject, v_semester);
    RETURN NEW;
  END IF;
END;$$;

CREATE TRIGGER trg_exam_result_after AFTER INSERT OR UPDATE OR DELETE ON public.exam_results
  FOR EACH ROW EXECUTE FUNCTION public.trg_exam_result_recompute();
