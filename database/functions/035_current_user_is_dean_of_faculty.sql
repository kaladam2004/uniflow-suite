-- Function/RPC 035: public.current_user_is_dean_of_faculty
-- Source: migration 037 (20260503200454_905f7776-bda8-4782-9583-09c9e3d58164.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.current_user_is_dean_of_faculty(_faculty_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND revoked_at IS NULL
      AND role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])
      AND faculty_id = _faculty_id
  );
$$;
