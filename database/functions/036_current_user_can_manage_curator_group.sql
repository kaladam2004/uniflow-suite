-- Function/RPC 036: public.current_user_can_manage_curator_group
-- Source: migration 038 (20260503201017_b3239890-72fd-47f3-b830-686399f86aff.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.current_user_can_manage_curator_group(_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.groups g
    JOIN public.user_roles ur
      ON ur.user_id = auth.uid()
     AND ur.revoked_at IS NULL
     AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])
     AND ur.faculty_id = g.faculty_id
    WHERE g.id = _group_id
      AND g.deleted_at IS NULL
  );
$$;
