-- Function/RPC 049: public.group_curator_user_id
-- Source: migration 086 (20260824134500_group_curator_lookup_fn.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.group_curator_user_id(_group_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ur.user_id
  FROM public.user_roles ur
  WHERE ur.group_id = _group_id
    AND ur.role = 'curator'::public.app_role
    AND ur.revoked_at IS NULL
  LIMIT 1;
$$;
