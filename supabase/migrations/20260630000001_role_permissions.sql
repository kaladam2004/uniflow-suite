-- role_permissions table: UI-level feature access control per role
-- This is separate from RLS policies (DB-level security remains unchanged)

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role       public.app_role NOT NULL,
  permission TEXT            NOT NULL,
  granted    BOOLEAN         NOT NULL DEFAULT FALSE,
  updated_by UUID            REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role, permission)
);

-- RLS: all authenticated users can read their own role's permissions
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS role_permissions_select ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_manage ON public.role_permissions;

CREATE POLICY role_permissions_select
  ON public.role_permissions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY role_permissions_manage
  ON public.role_permissions FOR ALL
  TO authenticated
  USING  (public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]));

-- ─── Seed default permissions ───────────────────────────────────────────────

INSERT INTO public.role_permissions (role, permission, granted) VALUES

-- ── super_admin: all permissions ──────────────────────────────────────────
('super_admin','dashboard.view_dashboard',   true),
('super_admin','dashboard.view_analytics',   true),
('super_admin','academic.manage_faculties',  true),
('super_admin','academic.manage_departments',true),
('super_admin','academic.manage_groups',     true),
('super_admin','academic.manage_subjects',   true),
('super_admin','academic.manage_curriculum', true),
('super_admin','academic.manage_schedule',   true),
('super_admin','academic.manage_calendar',   true),
('super_admin','journal.view_journal',       true),
('super_admin','journal.edit_journal',       true),
('super_admin','journal.manage_exams',       true),
('super_admin','journal.view_results',       true),
('super_admin','journal.manage_results',     true),
('super_admin','users.view_users',           true),
('super_admin','users.manage_users',         true),
('super_admin','users.assign_roles',         true),
('super_admin','users.revoke_roles',         true),
('super_admin','financial.view_contracts',   true),
('super_admin','financial.manage_contracts', true),
('super_admin','financial.manage_payments',  true),
('super_admin','services.manage_library',    true),
('super_admin','services.manage_dormitory',  true),
('super_admin','services.manage_announcements', true),
('super_admin','reports.view_reports',       true),
('super_admin','reports.export_data',        true),
('super_admin','reports.import_data',        true),
('super_admin','system.view_settings',       true),
('super_admin','system.manage_settings',     true),
('super_admin','system.manage_audit',        true),
('super_admin','system.system_backup',       true),
('super_admin','system.manage_ai',           true),

-- ── rector ────────────────────────────────────────────────────────────────
('rector','dashboard.view_dashboard',   true),
('rector','dashboard.view_analytics',   true),
('rector','academic.manage_faculties',  true),
('rector','academic.manage_departments',true),
('rector','academic.manage_groups',     true),
('rector','academic.manage_subjects',   true),
('rector','academic.manage_curriculum', true),
('rector','academic.manage_schedule',   true),
('rector','academic.manage_calendar',   true),
('rector','journal.view_journal',       true),
('rector','journal.manage_exams',       true),
('rector','journal.view_results',       true),
('rector','users.view_users',           true),
('rector','users.manage_users',         true),
('rector','financial.view_contracts',   true),
('rector','financial.manage_contracts', true),
('rector','financial.manage_payments',  true),
('rector','services.manage_announcements', true),
('rector','reports.view_reports',       true),
('rector','reports.export_data',        true),
('rector','system.view_settings',       true),
('rector','system.manage_audit',        true),

-- ── academic_council ──────────────────────────────────────────────────────
('academic_council','dashboard.view_dashboard',   true),
('academic_council','dashboard.view_analytics',   true),
('academic_council','academic.manage_curriculum', true),
('academic_council','academic.manage_calendar',   true),
('academic_council','journal.view_journal',       true),
('academic_council','journal.view_results',       true),
('academic_council','reports.view_reports',       true),
('academic_council','reports.export_data',        true),

-- ── dean ──────────────────────────────────────────────────────────────────
('dean','dashboard.view_dashboard',   true),
('dean','dashboard.view_analytics',   true),
('dean','academic.manage_departments',true),
('dean','academic.manage_groups',     true),
('dean','academic.manage_subjects',   true),
('dean','academic.manage_curriculum', true),
('dean','academic.manage_schedule',   true),
('dean','journal.view_journal',       true),
('dean','journal.view_results',       true),
('dean','users.view_users',           true),
('dean','financial.view_contracts',   true),
('dean','services.manage_announcements', true),
('dean','reports.view_reports',       true),
('dean','reports.export_data',        true),

-- ── vice_dean ─────────────────────────────────────────────────────────────
('vice_dean','dashboard.view_dashboard',   true),
('vice_dean','dashboard.view_analytics',   true),
('vice_dean','academic.manage_groups',     true),
('vice_dean','academic.manage_schedule',   true),
('vice_dean','journal.view_journal',       true),
('vice_dean','journal.view_results',       true),
('vice_dean','users.view_users',           true),
('vice_dean','financial.view_contracts',   true),
('vice_dean','reports.view_reports',       true),

-- ── head_of_department ────────────────────────────────────────────────────
('head_of_department','dashboard.view_dashboard',   true),
('head_of_department','academic.manage_groups',     true),
('head_of_department','academic.manage_subjects',   true),
('head_of_department','academic.manage_curriculum', true),
('head_of_department','journal.view_journal',       true),
('head_of_department','journal.edit_journal',       true),
('head_of_department','journal.view_results',       true),
('head_of_department','users.view_users',           true),
('head_of_department','reports.view_reports',       true),

-- ── teacher ───────────────────────────────────────────────────────────────
('teacher','dashboard.view_dashboard', true),
('teacher','journal.view_journal',     true),
('teacher','journal.edit_journal',     true),
('teacher','journal.manage_exams',     true),
('teacher','journal.view_results',     true),
('teacher','journal.manage_results',   true),
('teacher','academic.manage_schedule', true),

-- ── curator ───────────────────────────────────────────────────────────────
('curator','dashboard.view_dashboard', true),
('curator','academic.manage_groups',   true),
('curator','journal.view_journal',     true),
('curator','journal.view_results',     true),
('curator','users.view_users',         true),

-- ── student ───────────────────────────────────────────────────────────────
('student','dashboard.view_dashboard', true),
('student','journal.view_journal',     true),
('student','journal.view_results',     true),

-- ── parent ────────────────────────────────────────────────────────────────
('parent','dashboard.view_dashboard', true),
('parent','journal.view_results',     true),

-- ── registrar ─────────────────────────────────────────────────────────────
('registrar','dashboard.view_dashboard',   true),
('registrar','users.view_users',           true),
('registrar','users.manage_users',         true),
('registrar','academic.manage_groups',     true),
('registrar','financial.view_contracts',   true),
('registrar','financial.manage_contracts', true),
('registrar','reports.view_reports',       true),
('registrar','reports.export_data',        true),

-- ── librarian ─────────────────────────────────────────────────────────────
('librarian','dashboard.view_dashboard',  true),
('librarian','services.manage_library',   true),

-- ── dormitory_manager ─────────────────────────────────────────────────────
('dormitory_manager','dashboard.view_dashboard',   true),
('dormitory_manager','services.manage_dormitory',  true),
('dormitory_manager','users.view_users',           true),

-- ── exam_manager ──────────────────────────────────────────────────────────
('exam_manager','dashboard.view_dashboard', true),
('exam_manager','journal.manage_exams',     true),
('exam_manager','journal.view_results',     true),
('exam_manager','reports.view_reports',     true),

-- ── test_center_admin ─────────────────────────────────────────────────────
('test_center_admin','dashboard.view_dashboard', true),
('test_center_admin','journal.manage_exams',     true),
('test_center_admin','journal.view_results',     true),
('test_center_admin','reports.view_reports',     true)

ON CONFLICT (role, permission) DO NOTHING;
