-- ============================================================================
-- Муттаҳидсозии сиёсати profiles_select (бартараф кардани дастрасии
-- васеи ғайримаҳдуд барои dean/vice_dean/head_of_department)
--
-- Мушкилот: ду сиёсати PERMISSIVE-и алоҳида дар як вақт амал мекарданд —
--   • profiles_select_refined (20260512000001): ба dean/vice_dean/
--     head_of_department дастрасии ПУРРА ба ҳамаи profiles медод (бе
--     маҳдудияти факултет/кафедра).
--   • profiles_select (20260512000002): ҳамон нақшҳоро дуруст маҳдуд
--     мекард (dean/vice_dean → танҳо факултети худ, HOD → танҳо
--     кафедраи худ).
-- Азбаски сиёсатҳои PERMISSIVE бо OR муттаҳид мешаванд, сиёсати
-- ғайримаҳдуд ҳукмфармо буд ва сиёсати дурусти маҳдудшуда бетаъсир
-- мемонд — ин як privilege-escalation / over-exposure бузург буд.
--
-- Ҳал: як сиёсати ягонаи profiles_select бо ҳамаи 6 шарти зарурӣ,
-- бидуни шарти ғайримаҳдуди dean/vice_dean/head_of_department.
-- ============================================================================

DROP POLICY IF EXISTS "profiles_select_refined" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;

CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    -- Профили худи корбар
    auth.uid() = user_id

    -- Нақшҳои умумидонишгоҳӣ бо дастрасии пурра (мувофиқи вазифаашон
    -- дар тамоми система — тасдиқшуда бо current_user_can_view_curator_group()
    -- ва дигар ҷойҳои ин система)
    OR public.has_any_role(auth.uid(), ARRAY[
      'super_admin','rector','registrar','academic_council','exam_manager'
    ]::app_role[])

    -- dean/vice_dean: донишҷӯёни факултети худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean') AND ur.faculty_id IS NOT NULL
        AND ur.faculty_id = (SELECT s.faculty_id FROM public.students s WHERE s.user_id = profiles.user_id LIMIT 1)
    )

    -- dean/vice_dean: муаллимони факултети худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.teacher_profiles tp ON tp.user_id = profiles.user_id
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean') AND ur.faculty_id IS NOT NULL
        AND ur.faculty_id = tp.faculty_id AND tp.deleted_at IS NULL
    )

    -- head_of_department: муаллимони кафедраи худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.teacher_profiles tp ON tp.user_id = profiles.user_id
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = 'head_of_department' AND ur.department_id IS NOT NULL
        AND ur.department_id = tp.department_id AND tp.deleted_at IS NULL
    )

    -- curator: донишҷӯёни гурӯҳи худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur_me
      WHERE ur_me.user_id = auth.uid() AND ur_me.role = 'curator' AND ur_me.revoked_at IS NULL
        AND EXISTS (
          SELECT 1 FROM public.students s
          WHERE s.user_id = profiles.user_id AND s.group_id = ur_me.group_id
        )
    )

    -- teacher: донишҷӯёне, ки худаш дарс медиҳад
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.teacher_loads tl ON tl.group_id = s.group_id AND tl.teacher_id = auth.uid()
      WHERE s.user_id = profiles.user_id AND s.deleted_at IS NULL
    )
  );
