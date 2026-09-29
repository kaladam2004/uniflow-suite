-- Function/RPC 042: public.current_user_faculty_ids
-- Source: migration 051 (20260512124613_a27f36fe-03bb-41ec-925d-624163646ec0.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.current_user_faculty_ids()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(array_agg(faculty_id), ARRAY[]::uuid[])
  FROM public.user_roles
  WHERE user_id = auth.uid() AND revoked_at IS NULL
    AND role IN ('dean','vice_dean') AND faculty_id IS NOT NULL;
$$;
