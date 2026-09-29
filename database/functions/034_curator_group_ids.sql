-- Function/RPC 034: public.curator_group_ids
-- Source: migration 035 (20260503194140_3b363e6f-25ba-4f9b-ad69-4f9ed4cd0b73.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.curator_group_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT group_id
  FROM public.user_roles
  WHERE user_id = _user_id
    AND role = 'curator'::public.app_role
    AND revoked_at IS NULL
    AND group_id IS NOT NULL;
$$;
