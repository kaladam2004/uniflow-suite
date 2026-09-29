-- Function/RPC 004: public.has_any_role
-- Source: migration 001 (20260419155144_5daef787-3488-433f-a517-9c957db235ff.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id UUID, _roles public.app_role[])
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = ANY(_roles)
      AND revoked_at IS NULL
  );
$$;
