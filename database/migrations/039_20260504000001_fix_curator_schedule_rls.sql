-- =============================================================
-- Ислоҳи дастрасии куратор ба ҷадвал, дарсҳо ва профилҳо
-- =============================================================

-- 1. schedule_lessons: куратор дарсҳои гурӯҳи худро хонда метавонад
-- Мушкил: migration 20260501_fix_schedule_rls.sql нақши "curator"-ро
--         аз сиёсати sl_select хориҷ кард.
DROP POLICY IF EXISTS "sl_select" ON public.schedule_lessons;

CREATE POLICY "sl_select" ON public.schedule_lessons
  FOR SELECT TO authenticated
  USING (
    -- Муаллимон дарсҳои худро мебинанд
    teacher_id = auth.uid()
    -- Маъмурон ва кормандони академӣ ҳамаро мебинанд
    OR public.has_any_role(auth.uid(), ARRAY[
      'super_admin','rector','dean','vice_dean',
      'registrar','head_of_department','exam_manager'
    ]::app_role[])
    -- Донишҷӯён дарсҳои гурӯҳи худро мебинанд
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.group_id = schedule_lessons.group_id
        AND s.user_id = auth.uid()
    )
    -- Кураторон дарсҳои гурӯҳи худро мебинанд
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'curator'
        AND ur.group_id = schedule_lessons.group_id
        AND ur.revoked_at IS NULL
    )
  );

-- 2. lesson_instances: куратор сессияҳои дарсии гурӯҳи худро хонда метавонад
DROP POLICY IF EXISTS "li_select" ON public.lesson_instances;

CREATE POLICY "li_select" ON public.lesson_instances
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.schedule_lessons sl
      WHERE sl.id = schedule_lesson_id
        AND (
          sl.teacher_id = auth.uid()
          OR public.has_any_role(auth.uid(), ARRAY[
            'super_admin','rector','dean','vice_dean',
            'registrar','head_of_department'
          ]::app_role[])
          OR EXISTS (
            SELECT 1 FROM public.students s
            WHERE s.group_id = sl.group_id AND s.user_id = auth.uid()
          )
          OR EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
              AND ur.role = 'curator'
              AND ur.group_id = sl.group_id
              AND ur.revoked_at IS NULL
          )
        )
    )
  );

-- 3. profiles: куратор профили муаллимонро дида метавонад
--    (барои нишон додани номи муаллим дар ҷадвал)
DROP POLICY IF EXISTS "profiles_select_refined" ON public.profiles;

CREATE POLICY "profiles_select_refined" ON public.profiles
  FOR SELECT
  USING (
    -- Профили худ
    (auth.uid() = user_id)
    -- Маъмурони баланд ҳамаро мебинанд
    OR has_any_role(auth.uid(), ARRAY[
      'super_admin','rector','registrar',
      'academic_council','exam_manager'
    ]::app_role[])
    -- Декан/муовини декан: кормандони факултети худ
    OR EXISTS (
      SELECT 1 FROM user_roles ur_me
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
        AND ur_me.faculty_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM user_roles ur_them
          WHERE ur_them.user_id = profiles.user_id
            AND ur_them.faculty_id = ur_me.faculty_id
        )
    )
    -- Раиси кафедра: аъзои кафедраи худ
    OR EXISTS (
      SELECT 1 FROM user_roles ur_me
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = 'head_of_department'::app_role
        AND ur_me.department_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM user_roles ur_them
          WHERE ur_them.user_id = profiles.user_id
            AND ur_them.department_id = ur_me.department_id
        )
    )
    -- Декан/муовин: донишҷӯёни факултети худ
    OR EXISTS (
      SELECT 1 FROM user_roles ur_me
      JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
        AND ur_me.faculty_id = s.faculty_id
    )
    -- Раиси кафедра: донишҷӯёни кафедраи худ
    OR EXISTS (
      SELECT 1 FROM user_roles ur_me
      JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = 'head_of_department'::app_role
        AND ur_me.department_id = s.department_id
    )
    -- Куратор: донишҷӯёни гурӯҳи худ
    OR EXISTS (
      SELECT 1 FROM user_roles ur_me
      JOIN students s ON s.user_id = profiles.user_id AND s.deleted_at IS NULL
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.revoked_at IS NULL
        AND ur_me.role = 'curator'::app_role
        AND ur_me.group_id = s.group_id
    )
    -- Куратор: муаллимони гурӯҳи худ (барои ҷадвали ҳафта)
    OR (
      has_any_role(auth.uid(), ARRAY['curator'::app_role])
      AND EXISTS (
        SELECT 1 FROM user_roles ur_t
        WHERE ur_t.user_id = profiles.user_id
          AND ur_t.role = 'teacher'::app_role
          AND ur_t.revoked_at IS NULL
      )
    )
    -- Муаллим: донишҷӯёни гурӯҳҳое ки таълим медиҳад
    OR EXISTS (
      SELECT 1 FROM students s
      JOIN teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
      WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL
    )
    -- Маъмурони ҷадвал: профили ҳамаи муаллимон
    OR (
      has_any_role(auth.uid(), ARRAY[
        'dean'::app_role, 'vice_dean'::app_role, 'head_of_department'::app_role
      ])
      AND EXISTS (
        SELECT 1 FROM user_roles ur_t
        WHERE ur_t.user_id = profiles.user_id
          AND ur_t.role = 'teacher'::app_role
          AND ur_t.revoked_at IS NULL
      )
    )
  );

-- 4. teacher_loads: куратор барори барномаи гурӯҳи худро хонда метавонад
--    (барои рӯйхати фанҳо дар useCuratorSubjects)
--    Инчунин: added_at колонн нест, status ва hours_per_week иловаи нав
DROP POLICY IF EXISTS "tl_select" ON public.teacher_loads;

CREATE POLICY "tl_select" ON public.teacher_loads
  FOR SELECT TO authenticated
  USING (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY[
      'super_admin','rector','academic_council','dean','vice_dean',
      'head_of_department','registrar'
    ]::app_role[])
    -- Куратор дарсҳои гурӯҳи худро мебинад
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'curator'
        AND ur.group_id = teacher_loads.group_id
        AND ur.revoked_at IS NULL
    )
  );
