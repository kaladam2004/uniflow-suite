-- Function/RPC 038: public.current_user_can_view_schedule_teacher
-- Source: migration 041 (20260504051650_55386fb2-853b-45bc-88a6-0d649ef4b390.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.current_user_can_view_schedule_teacher(_teacher_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.schedule_lessons sl
    WHERE sl.teacher_id = _teacher_user_id
      AND public.current_user_can_view_curator_group(sl.group_id)
  )
  OR EXISTS (
    SELECT 1
    FROM public.teacher_loads tl
    WHERE tl.teacher_id = _teacher_user_id
      AND tl.deleted_at IS NULL
      AND public.current_user_can_view_curator_group(tl.group_id)
  );
$$;
