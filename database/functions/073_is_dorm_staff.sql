-- Function/RPC 073: public.is_dorm_staff
-- Source: migration 111 (20260907065437_5b750352-d24f-4827-b779-55f3315727f3.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.is_dorm_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id AND ur.revoked_at IS NULL
      AND ur.role = 'dormitory_manager'::app_role
  )
$$;
