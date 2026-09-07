-- audit_logs INSERT is broken system-wide, live-verified: every role
-- (student/teacher/dean/vice_dean/registrar all reconfirmed) gets a clean
-- 42501 "new row violates row-level security policy" — the standard
-- default-deny message for a table with RLS enabled and zero applicable
-- policies — even when actor_id correctly matches auth.uid(). This is the
-- exact same class of drift found earlier this session for
-- academic_council's syllabi access and dorm_rooms: a migration was
-- written and committed but never actually applied to this environment.
--
-- The intended fix already exists verbatim in
-- 20260713000002_audit_logs_insert_policy.sql (its own header explains why:
-- audit_logs was originally designed for SECURITY DEFINER trigger functions
-- only — see 20260419155144's "(no INSERT/UPDATE/DELETE policies — only
-- SECURITY DEFINER functions write)" comment — but logAudit(), the shared
-- client-side helper now used across many pages, does a plain authenticated
-- insert and was never covered by that design). This migration re-asserts
-- that exact same policy so it converges regardless of what's currently
-- live — no new access is being granted beyond what 20260713000002 already
-- intended, and it changes nothing else: audit_logs_select (super_admin +
-- rector only) was live-verified already correct and is left untouched, and
-- no UPDATE/DELETE policy is added — an audit trail must stay immutable to
-- everyone except direct DB access.
DROP POLICY IF EXISTS "audit_logs_insert_own" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_own"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid());
