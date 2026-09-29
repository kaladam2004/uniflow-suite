-- ============================================================
-- SMART UMS — Rector Faculty Hierarchy: Read-Only
-- The new /rector/faculties Executive Explorer is read-only by
-- design (no create/edit/delete UI at all). This migration makes
-- that a real guarantee at the database layer, not just a UI
-- convention: 'rector' had accidentally been granted full modify
-- rights (INSERT/UPDATE/DELETE) on faculties/departments/groups
-- by 20260420000005_metadata_rls_refinement.sql. super_admin
-- keeps unrestricted access; dean/vice_dean keep their existing
-- faculty-scoped modify rights on departments/groups. SELECT
-- access for rector (and everyone else) is untouched.
-- ============================================================

DROP POLICY IF EXISTS "faculties_admin_modify" ON public.faculties;
CREATE POLICY "faculties_admin_modify"
  ON public.faculties FOR ALL TO authenticated
  USING (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

DROP POLICY IF EXISTS "departments_admin_modify" ON public.departments;
CREATE POLICY "departments_admin_modify"
  ON public.departments FOR ALL TO authenticated
  USING (
    public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = departments.faculty_id
    )
  )
  WITH CHECK (
    public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = departments.faculty_id
    )
  );

DROP POLICY IF EXISTS "groups_admin_modify" ON public.groups;
CREATE POLICY "groups_admin_modify"
  ON public.groups FOR ALL TO authenticated
  USING (
    public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = groups.faculty_id
    )
  )
  WITH CHECK (
    public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = groups.faculty_id
    )
  );
