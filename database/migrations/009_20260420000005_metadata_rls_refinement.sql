-- ============================================================
-- SMART UMS — Metadata RLS Refinement
-- Context-based isolation for management roles
-- ============================================================

-- 1. FACULTIES: Only super_admin and rector can modify
DROP POLICY IF EXISTS "faculties_admin_all" ON public.faculties;
CREATE POLICY "faculties_admin_modify"
  ON public.faculties FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

-- 2. DEPARTMENTS: Dean/Vice-Dean manage only their faculty
DROP POLICY IF EXISTS "departments_admin_all" ON public.departments;
CREATE POLICY "departments_admin_modify"
  ON public.departments FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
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

-- 3. SUBJECTS: HOD manages own department, Dean manages own faculty
DROP POLICY IF EXISTS "subjects_modify" ON public.subjects;
CREATE POLICY "subjects_admin_modify"
  ON public.subjects FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.departments d ON d.id = subjects.department_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND (
          (ur.role IN ('dean','vice_dean') AND ur.faculty_id = d.faculty_id)
          OR (ur.role = 'head_of_department' AND ur.department_id = subjects.department_id)
        )
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.departments d ON d.id = subjects.department_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND (
          (ur.role IN ('dean','vice_dean') AND ur.faculty_id = d.faculty_id)
          OR (ur.role = 'head_of_department' AND ur.department_id = subjects.department_id)
        )
    )
  );

-- 4. CLASSROOMS: Dean/Vice-Dean manage only their faculty classrooms
DROP POLICY IF EXISTS "classrooms_admin_all" ON public.classrooms;
CREATE POLICY "classrooms_admin_modify"
  ON public.classrooms FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = classrooms.faculty_id
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id = classrooms.faculty_id
    )
  );

-- 5. GROUPS: Dean/Vice-Dean manage only their faculty groups
DROP POLICY IF EXISTS "groups_admin_all" ON public.groups;
CREATE POLICY "groups_admin_modify"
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

-- 6. TEACHER LOADS: Filtering for HOD and Dean
DROP POLICY IF EXISTS "tl_modify" ON public.teacher_loads;
CREATE POLICY "tl_admin_modify"
  ON public.teacher_loads FOR ALL TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.subjects s ON s.id = teacher_loads.subject_id
      JOIN public.departments d ON d.id = s.department_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND (
          (ur.role IN ('dean','vice_dean') AND ur.faculty_id = d.faculty_id)
          OR (ur.role = 'head_of_department' AND ur.department_id = s.department_id)
        )
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.subjects s ON s.id = teacher_loads.subject_id
      JOIN public.departments d ON d.id = s.department_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND (
          (ur.role IN ('dean','vice_dean') AND ur.faculty_id = d.faculty_id)
          OR (ur.role = 'head_of_department' AND ur.department_id = s.department_id)
        )
    )
  );

-- 7. PROFILES: Deans see all in faculty, HODs see all in department
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select_refined"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar']::app_role[])
    OR EXISTS (
      -- Dean/Vice-Dean sees everyone who has ANY role in their faculty
      SELECT 1 FROM public.user_roles ur_me
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role IN ('dean', 'vice_dean')
        AND ur_me.faculty_id IS NOT NULL 
        AND EXISTS (
          SELECT 1 FROM public.user_roles ur_them
          WHERE ur_them.user_id = profiles.user_id
            AND ur_them.faculty_id = ur_me.faculty_id
        )
    )
    OR EXISTS (
      -- Head of Department sees everyone who has ANY role in their department
      SELECT 1 FROM public.user_roles ur_me
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = 'head_of_department'
        AND ur_me.department_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.user_roles ur_them
          WHERE ur_them.user_id = profiles.user_id
            AND ur_them.department_id = ur_me.department_id
        )
    )
  );

