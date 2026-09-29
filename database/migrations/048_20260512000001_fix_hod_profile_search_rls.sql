-- =============================================================
-- Ислоҳи дастрасии мудири кафедра ба профилҳо
-- =============================================================

-- Мудири кафедра бояд тавонад ҳамаи профилҳоро бинад, 
-- то муаллимони навро аз базаи умумӣ ҷустуҷӯ ва илова карда тавонад.

DROP POLICY IF EXISTS "profiles_select_refined" ON public.profiles;

CREATE POLICY "profiles_select_refined" ON public.profiles
  FOR SELECT
  USING (
    -- Профили худ
    (auth.uid() = user_id)
    -- Маъмурони баланд ҳамаро мебинанд (илова кардани head_of_department)
    OR has_any_role(auth.uid(), ARRAY[
      'super_admin','rector','registrar',
      'academic_council','exam_manager','head_of_department','dean','vice_dean'
    ]::app_role[])
    -- Дастрасӣ барои куратор (сабт шуда буд)
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur_me
      WHERE ur_me.user_id = auth.uid()
        AND ur_me.role = 'curator'
        AND ur_me.revoked_at IS NULL
        AND EXISTS (
           SELECT 1 FROM public.students s
           WHERE s.user_id = profiles.user_id
             AND s.group_id = ur_me.group_id
        )
    )
    -- Дастрасии муаллимон ба донишҷӯёни худ
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
      WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL
    )
  );
