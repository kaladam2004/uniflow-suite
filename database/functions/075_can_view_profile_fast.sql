-- Function/RPC 075: public.can_view_profile_fast
-- Source: migration 114 (20260907070058_e667f693-a08e-4050-af6f-0b479962987e.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.can_view_profile_fast()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_dorm_staff(auth.uid())
      OR public.current_user_is_super_admin()
      OR public.has_any_role(auth.uid(), ARRAY['rector','registrar','academic_council','exam_manager']::public.app_role[])
$$;
