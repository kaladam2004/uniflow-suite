-- ============================================================
-- SMART UMS — Part 1 Migration
-- Профилҳо + Асоси тиҷоратӣ
-- ============================================================

-- ============================================================
-- 1. ENUM FIXES
-- ============================================================

-- Добавляем статус 'applicant' для студентов
ALTER TYPE public.student_status ADD VALUE IF NOT EXISTS 'applicant' BEFORE 'active';

-- Статусы для экзаменов
DO $$ BEGIN
  CREATE TYPE public.exam_status AS ENUM ('draft','scheduled','active','completed','retake','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Статусы для назначения учителей
DO $$ BEGIN
  CREATE TYPE public.assignment_status AS ENUM ('draft','confirmed','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Статусы для силлабуса
DO $$ BEGIN
  CREATE TYPE public.syllabus_status AS ENUM ('draft','submitted','approved','rejected','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Статусы для контракта
DO $$ BEGIN
  CREATE TYPE public.contract_status AS ENUM ('not_submitted','submitted','verified','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Академическая степень
DO $$ BEGIN
  CREATE TYPE public.academic_degree AS ENUM ('none','bachelor','specialist','master','phd','professor');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Уровень образования студента
DO $$ BEGIN
  CREATE TYPE public.education_level AS ENUM ('bachelor','specialist','master','phd');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- 2. ИСПРАВЛЕНИЯ СУЩЕСТВУЮЩИХ ТАБЛИЦ
-- ============================================================

-- 2.1 ratings: разрешить -1 (НБ)
ALTER TABLE public.ratings
  DROP CONSTRAINT IF EXISTS ratings_score_check,
  DROP CONSTRAINT IF EXISTS ratings_score_check1;
ALTER TABLE public.ratings
  ADD CONSTRAINT ratings_score_check CHECK (score BETWEEN -1 AND 100);

-- 2.2 groups: добавить curator_id
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS curator_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2.3 students: добавить недостающие поля
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS specialty TEXT,
  ADD COLUMN IF NOT EXISTS education_level public.education_level NOT NULL DEFAULT 'bachelor',
  ADD COLUMN IF NOT EXISTS graduation_year SMALLINT,
  ADD COLUMN IF NOT EXISTS pin TEXT; -- персональный идентификационный номер

-- 2.4 exams: добавить status
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS status public.exam_status NOT NULL DEFAULT 'draft';

-- 2.5 teacher_loads: добавить status
ALTER TABLE public.teacher_loads
  ADD COLUMN IF NOT EXISTS status public.assignment_status NOT NULL DEFAULT 'draft';

-- 2.6 final_results: добавить numeric_grade, verbal_label, recalculation
ALTER TABLE public.final_results
  ADD COLUMN IF NOT EXISTS numeric_grade SMALLINT,
  ADD COLUMN IF NOT EXISTS verbal_label TEXT,
  ADD COLUMN IF NOT EXISTS recalculated_count SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS recalculated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recalculated_at TIMESTAMPTZ;

-- ============================================================
-- 3. TEACHER PROFILES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.teacher_profiles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  faculty_id  UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  position    TEXT,
  academic_degree public.academic_degree NOT NULL DEFAULT 'none',
  specialization TEXT,
  work_start_date DATE,
  weekly_hours_limit SMALLINT NOT NULL DEFAULT 36,
  is_full_time BOOLEAN NOT NULL DEFAULT true,
  notes       TEXT,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_tp_updated BEFORE UPDATE ON public.teacher_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.teacher_educations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id    UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  institution   TEXT NOT NULL,
  degree        TEXT NOT NULL,
  field         TEXT,
  start_year    SMALLINT,
  end_year      SMALLINT,
  diploma_number TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_educations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_experiences (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  organization TEXT NOT NULL,
  position    TEXT NOT NULL,
  start_date  DATE,
  end_date    DATE,
  is_current  BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_experiences ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_publications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  journal     TEXT,
  year        SMALLINT,
  doi         TEXT,
  url         TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_publications ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  role        TEXT,
  start_date  DATE,
  end_date    DATE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_awards (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  issuer      TEXT,
  year        SMALLINT,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_awards ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_skills (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  skill       TEXT NOT NULL,
  level       TEXT, -- beginner / intermediate / advanced / expert
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_skills ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_languages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  language    TEXT NOT NULL,
  proficiency TEXT NOT NULL DEFAULT 'intermediate', -- A1..C2 or native
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_languages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.teacher_links (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  platform    TEXT NOT NULL, -- linkedin / orcid / github / researchgate / other
  url         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_links ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 4. PARENT PROFILES + PARENT-STUDENT LINK
-- ============================================================

CREATE TABLE IF NOT EXISTS public.parent_profiles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  relation    TEXT NOT NULL DEFAULT 'parent', -- mother / father / guardian
  workplace   TEXT,
  phone_alt   TEXT,
  notes       TEXT,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.parent_profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_pp_updated BEFORE UPDATE ON public.parent_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.parent_students (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID NOT NULL REFERENCES public.parent_profiles(id) ON DELETE CASCADE,
  student_id  UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  is_primary  BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(parent_id, student_id)
);
ALTER TABLE public.parent_students ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_ps_student ON public.parent_students(student_id);

-- ============================================================
-- 5. RATING PERIODS (давраи рейтинг)
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.rating_period_status AS ENUM ('draft','active','closed','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.rating_periods (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  kind        public.rating_kind NOT NULL, -- R1 or R2
  status      public.rating_period_status NOT NULL DEFAULT 'draft',
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  activated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ,
  closed_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  closed_at   TIMESTAMPTZ,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(semester_id, kind),
  CHECK(end_date >= start_date)
);
ALTER TABLE public.rating_periods ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_rp_updated BEFORE UPDATE ON public.rating_periods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Добавляем rating_period_id в ratings
ALTER TABLE public.ratings
  ADD COLUMN IF NOT EXISTS rating_period_id UUID REFERENCES public.rating_periods(id) ON DELETE SET NULL;

-- ============================================================
-- 6. SYLLABI + SYLLABUS TOPICS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.syllabi (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_load_id     UUID NOT NULL REFERENCES public.teacher_loads(id) ON DELETE CASCADE,
  subject_id          UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  group_id            UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  semester_id         UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  status              public.syllabus_status NOT NULL DEFAULT 'draft',
  submitted_at        TIMESTAMPTZ,
  reviewed_by         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at         TIMESTAMPTZ,
  review_notes        TEXT,
  deleted_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(teacher_load_id)
);
ALTER TABLE public.syllabi ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_syll_updated BEFORE UPDATE ON public.syllabi
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.syllabus_topics (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  syllabus_id UUID NOT NULL REFERENCES public.syllabi(id) ON DELETE CASCADE,
  week_number SMALLINT NOT NULL CHECK(week_number BETWEEN 1 AND 20),
  topic_tg    TEXT NOT NULL,
  topic_ru    TEXT,
  lesson_kind TEXT NOT NULL DEFAULT 'lecture' CHECK(lesson_kind IN ('lecture','seminar','lab','srs')),
  hours       SMALLINT NOT NULL DEFAULT 2 CHECK(hours > 0),
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_st_updated BEFORE UPDATE ON public.syllabus_topics
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_st_syllabus ON public.syllabus_topics(syllabus_id);

-- ============================================================
-- 7. HOMEWORK
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.homework_status AS ENUM ('draft','published','closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.homework_assignments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_instance_id  UUID REFERENCES public.lesson_instances(id) ON DELETE SET NULL,
  teacher_id          UUID NOT NULL,
  group_id            UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  subject_id          UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  semester_id         UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  title               TEXT NOT NULL,
  description         TEXT,
  file_url            TEXT,
  due_date            DATE NOT NULL,
  max_score           NUMERIC(5,2) NOT NULL DEFAULT 100,
  status              public.homework_status NOT NULL DEFAULT 'draft',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_hw_updated BEFORE UPDATE ON public.homework_assignments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_hw_group ON public.homework_assignments(group_id);

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM ('submitted','late','graded','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.homework_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id     UUID NOT NULL REFERENCES public.homework_assignments(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  file_url        TEXT,
  text_answer     TEXT,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  status          public.submission_status NOT NULL DEFAULT 'submitted',
  score           NUMERIC(5,2) CHECK(score IS NULL OR score >= 0),
  feedback        TEXT,
  graded_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  graded_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(homework_id, student_id)
);
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_hs_updated BEFORE UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_hs_student ON public.homework_submissions(student_id);

-- ============================================================
-- 8. TRANSCRIPTS
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.transcript_status AS ENUM ('draft','issued','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.transcripts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  status          public.transcript_status NOT NULL DEFAULT 'draft',
  issued_at       TIMESTAMPTZ,
  issued_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  document_number TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_tr_updated BEFORE UPDATE ON public.transcripts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_tr_student ON public.transcripts(student_id);

CREATE TABLE IF NOT EXISTS public.transcript_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_id   UUID NOT NULL REFERENCES public.transcripts(id) ON DELETE CASCADE,
  final_result_id UUID REFERENCES public.final_results(id) ON DELETE SET NULL,
  subject_id      UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  semester_id     UUID NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  r1_score        NUMERIC(5,2),
  r2_score        NUMERIC(5,2),
  exam_score      NUMERIC(5,2),
  final_score     NUMERIC(5,2),
  letter_grade    TEXT,
  numeric_grade   SMALLINT,
  verbal_label    TEXT,
  credits         NUMERIC(4,1),
  is_passed       BOOLEAN,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.transcript_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_ti_transcript ON public.transcript_items(transcript_id);

-- ============================================================
-- 9. CONTRACTS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.student_contracts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  status          public.contract_status NOT NULL DEFAULT 'not_submitted',
  contract_number TEXT,
  contract_date   DATE,
  amount          NUMERIC(12,2),
  currency        TEXT NOT NULL DEFAULT 'TJS',
  file_url        TEXT,
  notes           TEXT,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, academic_year_id)
);
ALTER TABLE public.student_contracts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_sc_updated BEFORE UPDATE ON public.student_contracts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_sc_student ON public.student_contracts(student_id);

CREATE TABLE IF NOT EXISTS public.contract_status_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id     UUID NOT NULL REFERENCES public.student_contracts(id) ON DELETE CASCADE,
  from_status     public.contract_status,
  to_status       public.contract_status NOT NULL,
  changed_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.contract_status_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_csh_contract ON public.contract_status_history(contract_id);

-- ============================================================
-- 10. NB HISTORY (Нарасидан ба миёна)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.nb_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id      UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  semester_id     UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  absence_count   SMALLINT NOT NULL DEFAULT 0,
  total_lessons   SMALLINT NOT NULL DEFAULT 0,
  attendance_pct  NUMERIC(5,2) GENERATED ALWAYS AS (
    CASE WHEN total_lessons = 0 THEN 0
         ELSE ROUND((absence_count::NUMERIC / total_lessons) * 100, 2)
    END
  ) STORED,
  is_nb           BOOLEAN NOT NULL DEFAULT false, -- >50% gaib
  nb_declared_at  TIMESTAMPTZ,
  nb_declared_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, subject_id, semester_id)
);
ALTER TABLE public.nb_records ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_nb_updated BEFORE UPDATE ON public.nb_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_nb_student ON public.nb_records(student_id);

-- ============================================================
-- 11. RISK SCORES + ALERTS
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.risk_level AS ENUM ('low','medium','high','critical');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.risk_scores (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  semester_id       UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  attendance_score  NUMERIC(5,2) NOT NULL DEFAULT 0,
  rating_score      NUMERIC(5,2) NOT NULL DEFAULT 0,
  exam_score_val    NUMERIC(5,2) NOT NULL DEFAULT 0,
  composite_score   NUMERIC(5,2) NOT NULL DEFAULT 0,
  risk_level        public.risk_level NOT NULL DEFAULT 'low',
  computed_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, semester_id)
);
ALTER TABLE public.risk_scores ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_rs_updated BEFORE UPDATE ON public.risk_scores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.risk_alerts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  risk_level  public.risk_level NOT NULL,
  reason      TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.risk_alerts ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_ra_student ON public.risk_alerts(student_id);

-- ============================================================
-- 12. ANNOUNCEMENTS (асос барои хабарнома)
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.announcement_audience AS ENUM ('all','faculty','group','role');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.announcements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  audience        public.announcement_audience NOT NULL DEFAULT 'all',
  faculty_id      UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  group_id        UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  target_role     public.app_role,
  is_published    BOOLEAN NOT NULL DEFAULT false,
  published_at    TIMESTAMPTZ,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_ann_updated BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 13. RLS ИСПРАВЛЕНИЯ
-- ============================================================

-- 13.1 profiles: rector/dean/curator/registrar бояд бубинанд
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id IS NOT NULL
        AND ur.faculty_id = (
          SELECT s.faculty_id FROM public.students s WHERE s.user_id = profiles.user_id LIMIT 1
        )
    )
  );

-- 13.2 faculties: rector ҳам тағйир дода метавонад
DROP POLICY IF EXISTS "faculties_admin_all" ON public.faculties;
CREATE POLICY "faculties_admin_all"
  ON public.faculties FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

-- 13.3 departments: dean/vice_dean/head_of_department дар факулта худ
DROP POLICY IF EXISTS "departments_admin_all" ON public.departments;
CREATE POLICY "departments_admin_all"
  ON public.departments FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean','head_of_department')
        AND ur.faculty_id = departments.faculty_id
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = departments.faculty_id
    )
  );

-- 13.4 groups: dean/vice_dean дар факулта худ
DROP POLICY IF EXISTS "groups_admin_all" ON public.groups;
CREATE POLICY "groups_admin_all"
  ON public.groups FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = groups.faculty_id
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = groups.faculty_id
    )
  );

-- 13.5 audit_logs: rector ҳам мебинад
DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

-- 13.6 user_can_view_student: curator → group_id скоп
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
    -- rector, registrar, academic_council: university-wide
    OR public.has_any_role(auth.uid(), ARRAY['rector','registrar','academic_council','exam_manager']::app_role[])
    -- dean/vice_dean: own faculty
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      WHERE s.id = _student_id
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = s.faculty_id
    )
    -- head_of_department: own department scope
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      WHERE s.id = _student_id
        AND ur.role = 'head_of_department'
        AND ur.faculty_id = s.faculty_id
    )
    -- teacher: own groups via teacher_loads
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
      WHERE s.id = _student_id
    )
    -- curator: only assigned group
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      WHERE s.id = _student_id
        AND ur.role = 'curator'
        AND ur.group_id = s.group_id
    )
    -- parent: linked child only
    OR EXISTS (
      SELECT 1 FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id AND ps.student_id = _student_id
      WHERE pp.user_id = auth.uid()
    );
$$;

-- 13.7 teacher_loads: head_of_department → own department
DROP POLICY IF EXISTS "tl_select" ON public.teacher_loads;
CREATE POLICY "tl_select"
  ON public.teacher_loads FOR SELECT TO authenticated USING (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','dean','vice_dean','registrar']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.subjects sub ON sub.id = teacher_loads.subject_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role = 'head_of_department'
        AND ur.department_id = sub.department_id
    )
    OR EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
      WHERE g.id = teacher_loads.group_id
        AND ur.role = 'curator'
        AND ur.group_id = teacher_loads.group_id
    )
  );

-- ============================================================
-- 14. RLS ДЛЯ НОВЫХ ТАБЛИЦ
-- ============================================================

-- teacher_profiles: own или admin/head_of_department дар ҳамон department
CREATE POLICY "tp_select"
  ON public.teacher_profiles FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[])
  );
CREATE POLICY "tp_modify"
  ON public.teacher_profiles FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department']::app_role[])
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department']::app_role[])
  );

-- teacher sub-tables: teacher видит своё, head/dean/super видят все
CREATE POLICY "te_select" ON public.teacher_educations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department']::app_role[]))));
CREATE POLICY "te_modify" ON public.teacher_educations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department']::app_role[]))));

CREATE POLICY "tex_select" ON public.teacher_experiences FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department']::app_role[]))));
CREATE POLICY "tex_modify" ON public.teacher_experiences FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department']::app_role[]))));

CREATE POLICY "tpub_select" ON public.teacher_publications FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','head_of_department']::app_role[]))));
CREATE POLICY "tpub_modify" ON public.teacher_publications FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND tp.user_id = auth.uid()));

CREATE POLICY "tpr_select" ON public.teacher_projects FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean']::app_role[]))));
CREATE POLICY "tpr_modify" ON public.teacher_projects FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND tp.user_id = auth.uid()));

CREATE POLICY "taw_select" ON public.teacher_awards FOR SELECT TO authenticated USING (true);
CREATE POLICY "taw_modify" ON public.teacher_awards FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND (tp.user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]))));

CREATE POLICY "tsk_select" ON public.teacher_skills FOR SELECT TO authenticated USING (true);
CREATE POLICY "tsk_modify" ON public.teacher_skills FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND tp.user_id = auth.uid()));

CREATE POLICY "tla_select" ON public.teacher_languages FOR SELECT TO authenticated USING (true);
CREATE POLICY "tla_modify" ON public.teacher_languages FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND tp.user_id = auth.uid()));

CREATE POLICY "tlk_select" ON public.teacher_links FOR SELECT TO authenticated USING (true);
CREATE POLICY "tlk_modify" ON public.teacher_links FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_profiles tp WHERE tp.id = teacher_id AND tp.user_id = auth.uid()));

-- parent_profiles: own OR super_admin/registrar
CREATE POLICY "pp_select" ON public.parent_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean','curator']::app_role[]));
CREATE POLICY "pp_modify" ON public.parent_profiles FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]))
  WITH CHECK (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));

-- parent_students
CREATE POLICY "ps_select" ON public.parent_students FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean','curator']::app_role[])
    OR EXISTS (SELECT 1 FROM public.parent_profiles pp WHERE pp.id = parent_id AND pp.user_id = auth.uid())
    OR public.user_can_view_student(student_id)
  );
CREATE POLICY "ps_modify" ON public.parent_students FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));

-- rating_periods: all see, only vice_dean/dean/super modify
CREATE POLICY "rp_select" ON public.rating_periods FOR SELECT TO authenticated USING (true);
CREATE POLICY "rp_modify" ON public.rating_periods FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean']::app_role[]));

-- syllabi: teacher sees own, head_of_department/dean see all in scope
CREATE POLICY "syll_select" ON public.syllabi FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role IN ('student','curator')
        AND ur.group_id = syllabi.group_id
    )
  );
CREATE POLICY "syll_modify" ON public.syllabi FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
        AND tl.status = 'confirmed'
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.id = syllabi.teacher_load_id AND tl.teacher_id = auth.uid()
    )
  );

-- syllabus_topics: same as syllabi
CREATE POLICY "sytop_select" ON public.syllabus_topics FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
    OR true -- students can read topics
  )));
CREATE POLICY "sytop_modify" ON public.syllabus_topics FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.syllabi s WHERE s.id = syllabus_id AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean']::app_role[])
    OR EXISTS (SELECT 1 FROM public.teacher_loads tl WHERE tl.id = s.teacher_load_id AND tl.teacher_id = auth.uid())
  )));

-- homework_assignments: teacher owns, students in group see published
CREATE POLICY "hw_select" ON public.homework_assignments FOR SELECT TO authenticated
  USING (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator']::app_role[])
    OR (status = 'published' AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.group_id = homework_assignments.group_id
        AND (s.user_id = auth.uid() OR public.user_can_view_student(s.id))
      LIMIT 1
    ))
  );
CREATE POLICY "hw_modify" ON public.homework_assignments FOR ALL TO authenticated
  USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean']::app_role[]))
  WITH CHECK (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[]));

-- homework_submissions: student owns, teacher sees for their homework
CREATE POLICY "hws_select" ON public.homework_submissions FOR SELECT TO authenticated
  USING (
    public.user_can_view_student(student_id)
    OR EXISTS (
      SELECT 1 FROM public.homework_assignments ha
      WHERE ha.id = homework_id AND ha.teacher_id = auth.uid()
    )
  );
CREATE POLICY "hws_modify" ON public.homework_submissions FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.homework_assignments ha WHERE ha.id = homework_id AND ha.teacher_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin']::app_role[])
  );

-- transcripts: student sees own, registrar/admin manages
CREATE POLICY "tr_select" ON public.transcripts FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id));
CREATE POLICY "tr_modify" ON public.transcripts FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[]));

CREATE POLICY "ti_select" ON public.transcript_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.transcripts t WHERE t.id = transcript_id AND public.user_can_view_student(t.student_id)));
CREATE POLICY "ti_modify" ON public.transcript_items FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));

-- student_contracts: student sees own, vice_dean/dean manage
CREATE POLICY "sc_select" ON public.student_contracts FOR SELECT TO authenticated
  USING (
    public.user_can_view_student(student_id)
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean','vice_dean','exam_manager']::app_role[])
  );
CREATE POLICY "sc_modify" ON public.student_contracts FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]));

CREATE POLICY "csh_select" ON public.contract_status_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.student_contracts sc WHERE sc.id = contract_id AND (
    public.user_can_view_student(sc.student_id)
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean','vice_dean']::app_role[])
  )));
CREATE POLICY "csh_insert" ON public.contract_status_history FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]));

-- nb_records
CREATE POLICY "nb_select" ON public.nb_records FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id));
CREATE POLICY "nb_modify" ON public.nb_records FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department','curator']::app_role[]));

-- risk_scores + alerts
CREATE POLICY "rsk_select" ON public.risk_scores FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','curator']::app_role[]));
CREATE POLICY "rsk_modify" ON public.risk_scores FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean']::app_role[]));

CREATE POLICY "ralt_select" ON public.risk_alerts FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','curator']::app_role[]));
CREATE POLICY "ralt_modify" ON public.risk_alerts FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean']::app_role[]));

-- announcements: all see published, author/admin manage
CREATE POLICY "ann_select" ON public.announcements FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL AND (
      is_published = true
      OR author_id = auth.uid()
      OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[])
    )
  );
CREATE POLICY "ann_modify" ON public.announcements FOR ALL TO authenticated
  USING (author_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]) OR author_id = auth.uid());

-- ============================================================
-- 15. ФУНКСИЯИ NUMERIC GRADE ВА VERBAL LABEL
-- ============================================================

CREATE OR REPLACE FUNCTION public.compute_numeric_grade(_score NUMERIC)
RETURNS SMALLINT
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 5
    WHEN _score >= 76 THEN 4
    WHEN _score >= 70 THEN 3
    WHEN _score >= 50 THEN 2
    ELSE 1
  END;
$$;

CREATE OR REPLACE FUNCTION public.compute_verbal_label(_score NUMERIC)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 'Аъло'
    WHEN _score >= 76 THEN 'Хуб'
    WHEN _score >= 70 THEN 'Қаноатбахш'
    WHEN _score >= 50 THEN 'Заиф'
    ELSE 'Қаноатбахш нест'
  END;
$$;

-- Обновляем recompute_final_result для включения numeric_grade и verbal_label
CREATE OR REPLACE FUNCTION public.recompute_final_result(
  _student_id UUID, _subject_id UUID, _semester_id UUID
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_r1 NUMERIC; v_r2 NUMERIC; v_exam NUMERIC;
  v_final NUMERIC; v_letter TEXT; v_numeric SMALLINT; v_verbal TEXT;
BEGIN
  SELECT score INTO v_r1 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id
     AND semester_id = _semester_id AND kind = 'R1';
  SELECT score INTO v_r2 FROM public.ratings
   WHERE student_id = _student_id AND subject_id = _subject_id
     AND semester_id = _semester_id AND kind = 'R2';
  SELECT er.score INTO v_exam
    FROM public.exam_results er
    JOIN public.exams e ON e.id = er.exam_id
   WHERE er.student_id = _student_id
     AND e.subject_id = _subject_id
     AND e.semester_id = _semester_id
     AND e.session = 'regular'
     AND er.is_absent = false
   ORDER BY er.created_at DESC LIMIT 1;

  IF v_r1 IS NOT NULL AND v_r2 IS NOT NULL AND v_exam IS NOT NULL THEN
    v_final  := ROUND( ((v_r1 + v_r2) / 4.0 - 1) + (v_exam / 2.0 + 1), 2);
    v_final  := GREATEST(0, LEAST(100, v_final));
    v_letter  := public.compute_letter_grade(v_final);
    v_numeric := public.compute_numeric_grade(v_final);
    v_verbal  := public.compute_verbal_label(v_final);
  ELSE
    v_final := NULL; v_letter := NULL; v_numeric := NULL; v_verbal := NULL;
  END IF;

  INSERT INTO public.final_results (
    student_id, subject_id, semester_id,
    r1_score, r2_score, exam_score,
    final_score, letter_grade, numeric_grade, verbal_label,
    is_passed, computed_at
  ) VALUES (
    _student_id, _subject_id, _semester_id,
    v_r1, v_r2, v_exam,
    v_final, v_letter, v_numeric, v_verbal,
    CASE WHEN v_final IS NULL THEN NULL ELSE v_final >= 50 END,
    now()
  )
  ON CONFLICT (student_id, subject_id, semester_id) DO UPDATE SET
    r1_score      = EXCLUDED.r1_score,
    r2_score      = EXCLUDED.r2_score,
    exam_score    = EXCLUDED.exam_score,
    final_score   = EXCLUDED.final_score,
    letter_grade  = EXCLUDED.letter_grade,
    numeric_grade = EXCLUDED.numeric_grade,
    verbal_label  = EXCLUDED.verbal_label,
    is_passed     = EXCLUDED.is_passed,
    computed_at   = now(),
    recalculated_count = final_results.recalculated_count + 1,
    recalculated_at    = now(),
    recalculated_by    = auth.uid();
END;
$$;

-- ============================================================
-- 16. TRIGGER: contract_status_history (automatic)
-- ============================================================

CREATE OR REPLACE FUNCTION public.trg_contract_status_history()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.contract_status_history (contract_id, from_status, to_status, changed_by)
    VALUES (NEW.id, OLD.status, NEW.status, auth.uid());
  END IF;
  RETURN NEW;
END;$$;

CREATE TRIGGER trg_contract_status
AFTER UPDATE ON public.student_contracts
FOR EACH ROW EXECUTE FUNCTION public.trg_contract_status_history();
