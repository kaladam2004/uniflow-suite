-- Function/RPC 102: public.get_teacher_directory
-- Source: migration 159 (20260915014632_teacher_directory_rpc.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.get_teacher_directory()
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id, p.first_name, p.last_name
  FROM public.profiles p
  WHERE p.deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = p.user_id AND ur.revoked_at IS NULL
        AND ur.role IN ('teacher', 'head_of_department')
    )
  ORDER BY p.last_name NULLS LAST, p.first_name NULLS LAST;
$$;
