-- Function/RPC 043: public.current_user_has_global_view
-- Source: migration 051 (20260512124613_a27f36fe-03bb-41ec-925d-624163646ec0.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.current_user_has_global_view()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND revoked_at IS NULL
      AND role IN ('rector','academic_council','registrar','super_admin')
  );
$$;
