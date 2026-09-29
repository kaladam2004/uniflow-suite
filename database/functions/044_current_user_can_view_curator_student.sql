-- Function/RPC 044: public.current_user_can_view_curator_student
-- Source: migration 052 (20260514140556_867d2734-0d9d-4f99-9a09-e4c2b2b5965a.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_student(_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_can_view_student(_student_id);
$$;
