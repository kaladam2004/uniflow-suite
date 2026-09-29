-- ════════════════════════════════════════════════════════════════════════
-- Data Exchange Center — new business modules (idempotent — all IF NOT EXISTS)
-- Applicants, Scholarships, Payroll, Assets/Inventory/Equipment
-- ════════════════════════════════════════════════════════════════════════

-- ── 1. applicants (Довталабон / Admissions) ─────────────────────────────
CREATE TABLE IF NOT EXISTS public.applicants (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name          TEXT        NOT NULL,
  birth_date         DATE,
  national_id        TEXT,
  phone              TEXT,
  email              TEXT,
  address            TEXT,
  desired_faculty_id UUID        REFERENCES public.faculties(id) ON DELETE SET NULL,
  desired_program    TEXT,
  education_level    TEXT,
  previous_school    TEXT,
  exam_score         NUMERIC,
  status             TEXT        NOT NULL DEFAULT 'pending', -- 'pending'|'accepted'|'rejected'|'enrolled'
  applied_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at        TIMESTAMPTZ,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS applicants_admin ON public.applicants;
CREATE POLICY applicants_admin ON public.applicants
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_applicants_status   ON public.applicants(status);
CREATE INDEX IF NOT EXISTS idx_applicants_faculty   ON public.applicants(desired_faculty_id);
CREATE INDEX IF NOT EXISTS idx_applicants_applied   ON public.applicants(applied_at DESC);

-- ── 2. scholarships (Стипендияҳо) ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.scholarships (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id  UUID        REFERENCES public.academic_years(id) ON DELETE SET NULL,
  type              TEXT        NOT NULL DEFAULT 'academic', -- 'academic'|'social'|'presidential'|'other'
  amount            NUMERIC     NOT NULL DEFAULT 0,
  currency          TEXT        NOT NULL DEFAULT 'TJS',
  status             TEXT       NOT NULL DEFAULT 'active', -- 'active'|'suspended'|'ended'
  start_date        DATE,
  end_date          DATE,
  granted_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  reason            TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS scholarships_admin ON public.scholarships;
CREATE POLICY scholarships_admin ON public.scholarships
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_scholarships_student ON public.scholarships(student_id);
CREATE INDEX IF NOT EXISTS idx_scholarships_status  ON public.scholarships(status);
CREATE INDEX IF NOT EXISTS idx_scholarships_year    ON public.scholarships(academic_year_id);

-- ── 3. payroll_entries (Музди меҳнат) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payroll_entries (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_month   INTEGER     NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_year    INTEGER     NOT NULL,
  base_salary    NUMERIC     NOT NULL DEFAULT 0,
  bonuses        NUMERIC     NOT NULL DEFAULT 0,
  deductions     NUMERIC     NOT NULL DEFAULT 0,
  net_amount     NUMERIC     NOT NULL DEFAULT 0,
  currency       TEXT        NOT NULL DEFAULT 'TJS',
  status         TEXT        NOT NULL DEFAULT 'draft', -- 'draft'|'approved'|'paid'
  paid_at        TIMESTAMPTZ,
  approved_by    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (staff_user_id, period_year, period_month)
);
ALTER TABLE public.payroll_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_entries_admin ON public.payroll_entries;
CREATE POLICY payroll_entries_admin ON public.payroll_entries
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_payroll_staff  ON public.payroll_entries(staff_user_id);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON public.payroll_entries(period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_payroll_status ON public.payroll_entries(status);

-- ── 4. assets (Дороиҳо / Муҷҳизот / Инвентар) ───────────────────────────
CREATE TABLE IF NOT EXISTS public.assets (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 TEXT        NOT NULL,
  category             TEXT        NOT NULL DEFAULT 'other', -- 'equipment'|'furniture'|'it'|'vehicle'|'lab'|'other'
  inventory_number     TEXT        UNIQUE,
  location             TEXT,
  classroom_id         UUID        REFERENCES public.classrooms(id) ON DELETE SET NULL,
  faculty_id           UUID        REFERENCES public.faculties(id) ON DELETE SET NULL,
  purchase_date        DATE,
  purchase_value       NUMERIC,
  currency             TEXT        NOT NULL DEFAULT 'TJS',
  condition            TEXT        NOT NULL DEFAULT 'good', -- 'new'|'good'|'fair'|'damaged'|'written_off'
  status               TEXT        NOT NULL DEFAULT 'in_use', -- 'in_use'|'in_storage'|'under_repair'|'disposed'
  responsible_user_id  UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  notes                TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS assets_admin ON public.assets;
CREATE POLICY assets_admin ON public.assets
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_assets_category ON public.assets(category);
CREATE INDEX IF NOT EXISTS idx_assets_status   ON public.assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_faculty  ON public.assets(faculty_id);
