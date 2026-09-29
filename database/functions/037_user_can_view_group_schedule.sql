-- Function/RPC 037: public.user_can_view_group_schedule
-- Source: migration 040 (20260504050253_644bd6f8-eca7-48c9-ad70-efb36cd1b589.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.user_can_view_group_schedule(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_can_view_curator_group(p_group_id);
$$;
