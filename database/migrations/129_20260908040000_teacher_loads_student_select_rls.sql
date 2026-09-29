-- Real root cause of "Курсҳо/Журнал ҳамеша холианд" (Courses/Journal always
-- empty), found by comparing the SQL Editor's count(*) (10/6/9 rows, real,
-- confirmed present) against the exact same query run as the authenticated
-- student via the REST API (0 rows every time): teacher_loads' RLS SELECT
-- policy (public.tl_select, last redefined in
-- 20260514140556_867d2734-0d9d-4f99-9a09-e4c2b2b5965a.sql) never had a
-- branch for the student role at all — only teacher/dean/vice_dean/HOD/
-- curator/admin roles can read it. Every migration that seeded teacher_loads
-- this session actually worked; the rows were simply invisible to the
-- student's own browser session the whole time. This is a pre-existing gap
-- that would affect every student, not just this one.
--
-- Adds one more OR-branch: a student may read their own group's
-- teacher_loads rows. Every other clause is preserved byte-for-byte from
-- the live policy.

DROP POLICY IF EXISTS tl_select ON public.teacher_loads;
DROP POLICY IF EXISTS "tl_select" ON public.teacher_loads;
CREATE POLICY tl_select ON public.teacher_loads
FOR SELECT TO authenticated
USING (
  deleted_at IS NULL
  AND (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','registrar','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1
      FROM public.groups g
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
       AND ur.faculty_id = g.faculty_id
      WHERE g.id = teacher_loads.group_id
        AND g.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.subjects sub
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role
       AND ur.department_id = sub.department_id
      WHERE sub.id = teacher_loads.subject_id
        AND sub.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role
        AND ur.group_id = teacher_loads.group_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.students st
      WHERE st.user_id = auth.uid()
        AND st.group_id = teacher_loads.group_id
        AND st.deleted_at IS NULL
    )
  )
);
