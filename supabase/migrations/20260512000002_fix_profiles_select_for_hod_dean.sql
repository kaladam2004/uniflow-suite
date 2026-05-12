-- Fix: head_of_department ва dean profiles-и омӯзгорони кафедра/факултаи худро дида метавонанд
-- Мушкил: profiles_select RLS сиёсат HOD ва dean-ро дар рӯйхат нагузошта буд,
--         аз ин сабаб teacher_profiles + profiles join ҳеҷ натиҷа намедод.

DROP POLICY IF EXISTS "profiles_select" ON public.profiles;

CREATE POLICY "profiles_select"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    -- худи корбар
    auth.uid() = user_id

    -- супер-роҳбарон
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar']::app_role[])

    -- dean/vice_dean: донишҷӯёни факултаи худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id IS NOT NULL
        AND ur.faculty_id = (
          SELECT s.faculty_id FROM public.students s WHERE s.user_id = profiles.user_id LIMIT 1
        )
    )

    -- dean/vice_dean: омӯзгорони факултаи худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.teacher_profiles tp ON tp.user_id = profiles.user_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role IN ('dean','vice_dean')
        AND ur.faculty_id IS NOT NULL
        AND ur.faculty_id = tp.faculty_id
        AND tp.deleted_at IS NULL
    )

    -- head_of_department: омӯзгорони кафедраи худ
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.teacher_profiles tp ON tp.user_id = profiles.user_id
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role = 'head_of_department'
        AND ur.department_id IS NOT NULL
        AND ur.department_id = tp.department_id
        AND tp.deleted_at IS NULL
    )
  );
