-- SMART UMS Phase 2 — RBAC/RLS hardening for AI and academic data

CREATE OR REPLACE FUNCTION public.user_can_view_student(_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.id = _student_id
        AND s.user_id = auth.uid()
        AND s.deleted_at IS NULL
    )
    OR public.has_any_role(auth.uid(), ARRAY['rector','registrar','academic_council','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
       AND ur.faculty_id = s.faculty_id
      WHERE s.id = _student_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role
       AND ur.department_id = s.department_id
      WHERE s.id = _student_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.teacher_loads tl
        ON tl.group_id = s.group_id
       AND tl.teacher_id = auth.uid()
       AND tl.deleted_at IS NULL
      WHERE s.id = _student_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = 'curator'::public.app_role
       AND ur.group_id = s.group_id
      WHERE s.id = _student_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      WHERE pp.user_id = auth.uid()
        AND ps.student_id = _student_id
        AND pp.deleted_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_group(_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','academic_council','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role
        AND ur.group_id = _group_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.groups g
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
       AND ur.faculty_id = g.faculty_id
      WHERE g.id = _group_id
        AND g.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      JOIN public.user_roles ur
        ON ur.user_id = auth.uid()
       AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role
       AND ur.department_id = s.department_id
      WHERE s.group_id = _group_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.teacher_loads tl
      WHERE tl.teacher_id = auth.uid()
        AND tl.group_id = _group_id
        AND tl.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.user_id = auth.uid()
        AND s.group_id = _group_id
        AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      JOIN public.students s ON s.id = ps.student_id
      WHERE pp.user_id = auth.uid()
        AND s.group_id = _group_id
        AND s.deleted_at IS NULL
        AND pp.deleted_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_student(_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_can_view_student(_student_id);
$$;

DROP POLICY IF EXISTS students_select ON public.students;
DROP POLICY IF EXISTS "students_select" ON public.students;
CREATE POLICY students_select ON public.students
FOR SELECT TO authenticated
USING (public.user_can_view_student(id));

DROP POLICY IF EXISTS groups_select_authenticated ON public.groups;
DROP POLICY IF EXISTS "groups_select_authenticated" ON public.groups;
DROP POLICY IF EXISTS groups_select ON public.groups;
CREATE POLICY groups_select ON public.groups
FOR SELECT TO authenticated
USING (deleted_at IS NULL AND public.current_user_can_view_curator_group(id));

DROP POLICY IF EXISTS sl_select ON public.schedule_lessons;
DROP POLICY IF EXISTS "sl_select" ON public.schedule_lessons;
CREATE POLICY sl_select ON public.schedule_lessons
FOR SELECT TO authenticated
USING (public.current_user_can_view_curator_group(group_id));

DROP POLICY IF EXISTS li_select ON public.lesson_instances;
DROP POLICY IF EXISTS "li_select" ON public.lesson_instances;
CREATE POLICY li_select ON public.lesson_instances
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.schedule_lessons sl
    WHERE sl.id = lesson_instances.schedule_lesson_id
      AND public.current_user_can_view_curator_group(sl.group_id)
  )
);

DROP POLICY IF EXISTS att_select ON public.attendance;
DROP POLICY IF EXISTS "att_select" ON public.attendance;
CREATE POLICY att_select ON public.attendance
FOR SELECT TO authenticated
USING (
  public.user_can_view_student(student_id)
  OR EXISTS (
    SELECT 1
    FROM public.lesson_instances li
    JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
    WHERE li.id = attendance.lesson_instance_id
      AND public.current_user_can_view_curator_group(sl.group_id)
  )
);

DROP POLICY IF EXISTS rt_select ON public.ratings;
DROP POLICY IF EXISTS "rt_select" ON public.ratings;
CREATE POLICY rt_select ON public.ratings
FOR SELECT TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.current_user_can_view_curator_group(group_id)
  OR public.user_can_view_student(student_id)
);

DROP POLICY IF EXISTS fr_select ON public.final_results;
DROP POLICY IF EXISTS "fr_select" ON public.final_results;
CREATE POLICY fr_select ON public.final_results
FOR SELECT TO authenticated
USING (public.user_can_view_student(student_id));

DROP POLICY IF EXISTS er_select ON public.exam_results;
DROP POLICY IF EXISTS "er_select" ON public.exam_results;
CREATE POLICY er_select ON public.exam_results
FOR SELECT TO authenticated
USING (
  public.user_can_view_student(student_id)
  OR EXISTS (
    SELECT 1
    FROM public.exams e
    WHERE e.id = exam_results.exam_id
      AND (e.examiner_id = auth.uid() OR public.current_user_can_view_curator_group(e.group_id))
  )
);

DROP POLICY IF EXISTS ex_select ON public.exams;
DROP POLICY IF EXISTS "ex_select" ON public.exams;
CREATE POLICY ex_select ON public.exams
FOR SELECT TO authenticated
USING (
  examiner_id = auth.uid()
  OR public.current_user_can_view_curator_group(group_id)
);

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
  )
);

DROP POLICY IF EXISTS hw_select ON public.homework_assignments;
DROP POLICY IF EXISTS "hw_select" ON public.homework_assignments;
CREATE POLICY hw_select ON public.homework_assignments
FOR SELECT TO authenticated
USING (
  teacher_id = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','academic_council','registrar']::public.app_role[])
  OR public.current_user_can_view_curator_group(group_id)
  OR EXISTS (
    SELECT 1
    FROM public.students s
    WHERE s.group_id = homework_assignments.group_id
      AND public.user_can_view_student(s.id)
    LIMIT 1
  )
);

DROP POLICY IF EXISTS hws_select ON public.homework_submissions;
DROP POLICY IF EXISTS "hws_select" ON public.homework_submissions;
CREATE POLICY hws_select ON public.homework_submissions
FOR SELECT TO authenticated
USING (
  public.user_can_view_student(student_id)
  OR EXISTS (
    SELECT 1
    FROM public.homework_assignments ha
    WHERE ha.id = homework_submissions.homework_id
      AND (ha.teacher_id = auth.uid() OR public.current_user_can_view_curator_group(ha.group_id))
  )
);

DROP POLICY IF EXISTS rsk_select ON public.risk_scores;
DROP POLICY IF EXISTS "rsk_select" ON public.risk_scores;
CREATE POLICY rsk_select ON public.risk_scores
FOR SELECT TO authenticated
USING (public.user_can_view_student(student_id));

DROP POLICY IF EXISTS ralt_select ON public.risk_alerts;
DROP POLICY IF EXISTS "ralt_select" ON public.risk_alerts;
CREATE POLICY ralt_select ON public.risk_alerts
FOR SELECT TO authenticated
USING (public.user_can_view_student(student_id));

DROP POLICY IF EXISTS nb_select ON public.nb_records;
DROP POLICY IF EXISTS "nb_select" ON public.nb_records;
CREATE POLICY nb_select ON public.nb_records
FOR SELECT TO authenticated
USING (public.user_can_view_student(student_id));

DROP POLICY IF EXISTS sc_select ON public.student_contracts;
DROP POLICY IF EXISTS "sc_select" ON public.student_contracts;
CREATE POLICY sc_select ON public.student_contracts
FOR SELECT TO authenticated
USING (public.user_can_view_student(student_id));

DROP POLICY IF EXISTS "Users can view their own sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "Users can create sessions" ON public.chat_sessions;
DROP POLICY IF EXISTS "Users can update their own sessions" ON public.chat_sessions;
CREATE POLICY chat_sessions_select_own ON public.chat_sessions
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = chat_sessions.user_id
      AND p.user_id = auth.uid()
  )
  OR public.current_user_is_super_admin()
);
CREATE POLICY chat_sessions_insert_own ON public.chat_sessions
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = chat_sessions.user_id
      AND p.user_id = auth.uid()
  )
);
CREATE POLICY chat_sessions_update_own ON public.chat_sessions
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = chat_sessions.user_id
      AND p.user_id = auth.uid()
  )
  OR public.current_user_is_super_admin()
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = chat_sessions.user_id
      AND p.user_id = auth.uid()
  )
  OR public.current_user_is_super_admin()
);

DROP POLICY IF EXISTS "Users can view messages from their sessions" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can insert messages to their sessions" ON public.chat_messages;
CREATE POLICY chat_messages_select_own ON public.chat_messages
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.chat_sessions cs
    JOIN public.profiles p ON p.id = cs.user_id
    WHERE cs.id = chat_messages.session_id
      AND p.user_id = auth.uid()
  )
  OR public.current_user_is_super_admin()
);
CREATE POLICY chat_messages_insert_own ON public.chat_messages
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.chat_sessions cs
    JOIN public.profiles p ON p.id = cs.user_id
    WHERE cs.id = chat_messages.session_id
      AND p.user_id = auth.uid()
  )
);
