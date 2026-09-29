-- Found while fixing /teacher/exams's scoping (previous migration): its
-- "Омӯзгор" filter dropdown loads teachers via
--   supabase.from("profiles").select(...).is("deleted_at", null)
-- — every profile in the university, no filter at all — then narrows to
-- teachers client-side against a separate user_roles fetch. Confirmed live:
-- this 500s with the same 57014 statement-timeout as the journal roster bug
-- (20260915004827), for the same reason: profiles_select_refined's 10-branch
-- RLS policy evaluated per row over a table this size is expensive, and an
-- unfiltered `deleted_at IS NULL` scan is the worst case of that — every
-- row in the whole table is a candidate.
--
-- Fix: same shape as get_group_roster — one directory RPC, SECURITY DEFINER,
-- authorization decided once (any authenticated user; this only returns
-- names for filtering an exam list, the same names already visible to
-- everyone with access to this page today, not new exposure) rather than
-- per-row.

CREATE OR REPLACE FUNCTION public.get_teacher_directory()
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id, p.first_name, p.last_name
  FROM public.profiles p
  WHERE p.deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = p.user_id AND ur.revoked_at IS NULL
        AND ur.role IN ('teacher', 'head_of_department')
    )
  ORDER BY p.last_name NULLS LAST, p.first_name NULLS LAST;
$$;

GRANT EXECUTE ON FUNCTION public.get_teacher_directory() TO authenticated;

COMMENT ON FUNCTION public.get_teacher_directory IS
  'Names of everyone holding teacher/head_of_department, for filter
  dropdowns (e.g. ExamsPage''s "Омӯзгор" filter) that used to fetch every
  row of profiles unfiltered and hit statement_timeout under
  profiles_select_refined''s per-row RLS. SECURITY DEFINER, authorized once
  for any authenticated caller rather than per profile row. Added
  2026-09-15.';
