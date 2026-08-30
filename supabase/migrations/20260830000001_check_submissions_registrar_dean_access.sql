-- Fix: registrar (and dean) cannot see or open payment-check ("чек") receipts
--
-- ContractsPage.tsx / ManagerCenter already grants the "Чекҳо" (checks) tab
-- to registrar and dean client-side:
--   enabled: hasAnyRole(["vice_dean", "super_admin", "dean", "registrar"])
-- but the RLS policies created in 20260423000001_check_upload_payment_system.sql
-- for both public.check_submissions and the storage.objects rows in the
-- 'check-uploads' bucket only ever allowed vice_dean (faculty-scoped) and
-- super_admin/admin. registrar and dean silently got zero rows back (RLS
-- filters rows without raising an error), so the tab looked empty and any
-- receipt they could still reach (e.g. via a direct id) failed to open —
-- reported by users as "чекхо кушода намешавад" ("receipts won't open").
--
-- student_contracts already treats registrar/dean as institution-wide roles
-- (see "sc_select"/"sc_modify" in 20260420000001_part1_profiles_and_core_business.sql),
-- so we mirror that same non-faculty-scoped access here instead of the
-- faculty-scoped pattern used for vice_dean.

-- ── check_submissions: let registrar/dean see and review every submission ──
DROP POLICY IF EXISTS check_submissions_select_registrar_dean ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_update_registrar_dean ON public.check_submissions;
DROP POLICY IF EXISTS check_approval_history_select_registrar_dean ON public.check_approval_history;
DROP POLICY IF EXISTS check_approval_history_insert_registrar_dean ON public.check_approval_history;
DROP POLICY IF EXISTS check_uploads_select_registrar_dean ON storage.objects;

CREATE POLICY check_submissions_select_registrar_dean ON public.check_submissions
    FOR SELECT TO authenticated
    USING (public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[]));

CREATE POLICY check_submissions_update_registrar_dean ON public.check_submissions
    FOR UPDATE TO authenticated
    USING (public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[]))
    WITH CHECK (public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[]));

-- ── check_approval_history: same reviewers need to read the audit trail ──
CREATE POLICY check_approval_history_select_registrar_dean ON public.check_approval_history
    FOR SELECT TO authenticated
    USING (public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[]));

CREATE POLICY check_approval_history_insert_registrar_dean ON public.check_approval_history
    FOR INSERT TO authenticated
    WITH CHECK (
        changed_by = auth.uid()
        AND public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[])
    );

-- ── check-uploads storage bucket: let registrar/dean actually open the file ──
CREATE POLICY check_uploads_select_registrar_dean ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'check-uploads'
        AND public.has_any_role(auth.uid(), ARRAY['registrar','dean']::public.app_role[])
    );
