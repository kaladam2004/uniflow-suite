-- Function/RPC 101: public.get_group_roster
-- Source: migration 158 (20260915004827_group_roster_rpc.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.get_group_roster(p_group_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  student_id_number text,
  first_name text,
  last_name text,
  avatar_url text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF NOT public.current_user_can_view_curator_group(p_group_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: шумо ҳуқуқи дидани рӯйхати ин гурӯҳро надоред';
  END IF;

  RETURN QUERY
  SELECT s.id, s.user_id, s.student_id_number, p.first_name, p.last_name, p.avatar_url
  FROM public.students s
  LEFT JOIN public.profiles p ON p.user_id = s.user_id
  WHERE s.group_id = p_group_id AND s.deleted_at IS NULL
  ORDER BY p.last_name NULLS LAST, p.first_name NULLS LAST;
END;
$$;
