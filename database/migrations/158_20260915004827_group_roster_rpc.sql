-- The 20260915002145 index fix (teacher_loads(teacher_id, group_id)) was
-- necessary but not sufficient — confirmed live: /teacher/journal's
-- profiles?user_id=in.(...31 ids) still times out (57014) after that
-- migration was applied. The remaining cost isn't one missing index: it's
-- that profiles_select_refined has grown to 10 OR-branches (auth.uid()=
-- user_id, can_view_profile_fast(), dean/vice_dean-by-faculty, HOD-by-
-- department, dean/vice_dean-student-in-my-faculty, HOD-student-in-my-
-- department, curator-student-in-my-group, teacher-via-teacher_loads,
-- staff-viewing-teacher-profiles, parent-viewing-children), each a
-- correlated EXISTS keyed off the per-row `profiles.user_id` — Postgres
-- re-evaluates that whole chain once per candidate row. For a teacher
-- fetching a full class roster (~30+ rows), that's 30+ evaluations of a
-- 10-branch policy, only one branch of which (teacher) will ever be true
-- for that caller — the other 9 still cost something on every row.
--
-- This is a real, general cost of a multi-tenant RLS policy serving many
-- different access patterns on a per-row basis — no single extra index
-- fixes it, because the expense is the branch *count* under correlation,
-- not a missing lookup path in any one branch.
--
-- Fix: sidestep it for this bulk-fetch case specifically. A teacher (or
-- dean/curator/etc.) asking "who's in group X" already has ONE clear
-- yes/no authorization question, not 30 independent ones —
-- current_user_can_view_curator_group(_group_id) (20260907070058) already
-- answers exactly that, and unlike the RLS policy's per-row check, calling
-- it here is against a query PARAMETER (constant across the whole call),
-- so Postgres evaluates it once, not once per row. Authorize once, then
-- read students+profiles directly as SECURITY DEFINER (bypassing the
-- per-row profiles RLS entirely for this already-authorized read).

CREATE OR REPLACE FUNCTION public.get_group_roster(p_group_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  student_id_number text,
  first_name text,
  last_name text,
  avatar_url text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF NOT public.current_user_can_view_curator_group(p_group_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: шумо ҳуқуқи дидани рӯйхати ин гурӯҳро надоред';
  END IF;

  RETURN QUERY
  SELECT s.id, s.user_id, s.student_id_number, p.first_name, p.last_name, p.avatar_url
  FROM public.students s
  LEFT JOIN public.profiles p ON p.user_id = s.user_id
  WHERE s.group_id = p_group_id AND s.deleted_at IS NULL
  ORDER BY p.last_name NULLS LAST, p.first_name NULLS LAST;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_group_roster(uuid) TO authenticated;

COMMENT ON FUNCTION public.get_group_roster IS
  'Bulk-fetch a group''s students + profile names for pages that need the
  whole roster at once (e.g. /teacher/journal), without incurring
  profiles_select_refined''s 10-branch RLS policy once per row. Authorizes
  once via current_user_can_view_curator_group, then reads directly as
  SECURITY DEFINER. Added 2026-09-15 after the equivalent PostgREST query
  (students, then profiles?user_id=in.(...)) was confirmed live to hit
  statement_timeout (57014) for a full class-sized group even with the
  teacher_loads index from 20260915002145.';
