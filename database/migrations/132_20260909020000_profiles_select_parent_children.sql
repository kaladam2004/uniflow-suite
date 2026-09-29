-- Parents could never read their own children's profiles.tsx (first_name/
-- last_name/avatar_url), even though parent_students/parent_profiles
-- correctly link them — the embedded PostgREST join
-- `profiles!students_profile_fkey(...)` used by useParentChildren()
-- (src/pages/parent/parentData.ts) silently returned `profile: null` for
-- every child under a real parent session, because "profiles_select_refined"
-- (20260907070058) has a branch for every staff relationship (curator,
-- teacher via teacher_loads, dean/vice_dean/hod by faculty/department) but
-- none for parent -> child. Confirmed live: the exact same join returns
-- real names as super_admin but `null` as parent@smartums.tj for the same
-- two real student rows. Same silent-invisibility RLS bug class as the
-- teacher_loads gap fixed in 20260908040000 — the data and the join are
-- both fine, only the RLS policy was missing this one branch.
--
-- The needed parent->child EXISTS shape already exists verbatim in
-- current_user_can_view_curator_group() (added in the same 20260907070058
-- migration) — reused here instead of re-deriving it.

DROP POLICY IF EXISTS "profiles_select_refined" ON public.profiles;

CREATE POLICY "profiles_select_refined"
ON public.profiles FOR SELECT
USING (
  (auth.uid() = user_id)
  OR public.can_view_profile_fast()
  OR (EXISTS ( SELECT 1
   FROM user_roles ur_me
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.revoked_at IS NULL) AND (ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])) AND (ur_me.faculty_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM user_roles ur_them
          WHERE ((ur_them.user_id = profiles.user_id) AND (ur_them.faculty_id = ur_me.faculty_id)))))))
  OR (EXISTS ( SELECT 1
   FROM user_roles ur_me
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.revoked_at IS NULL) AND (ur_me.role = 'head_of_department'::app_role) AND (ur_me.department_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM user_roles ur_them
          WHERE ((ur_them.user_id = profiles.user_id) AND (ur_them.department_id = ur_me.department_id)))))))
  OR (EXISTS ( SELECT 1
   FROM (user_roles ur_me
     JOIN students s ON (((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL))))
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.revoked_at IS NULL) AND (ur_me.role = ANY (ARRAY['dean'::app_role, 'vice_dean'::app_role])) AND (ur_me.faculty_id = s.faculty_id))))
  OR (EXISTS ( SELECT 1
   FROM (user_roles ur_me
     JOIN students s ON (((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL))))
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.revoked_at IS NULL) AND (ur_me.role = 'head_of_department'::app_role) AND (ur_me.department_id = s.department_id))))
  OR (EXISTS ( SELECT 1
   FROM (user_roles ur_me
     JOIN students s ON (((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL))))
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.revoked_at IS NULL) AND (ur_me.role = 'curator'::app_role) AND (ur_me.group_id = s.group_id))))
  OR (EXISTS ( SELECT 1
   FROM (students s
     JOIN teacher_loads tl ON (((tl.group_id = s.group_id) AND (tl.teacher_id = auth.uid()))))
  WHERE ((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL))))
  OR (has_any_role(auth.uid(), ARRAY['dean'::app_role, 'vice_dean'::app_role, 'head_of_department'::app_role]) AND (EXISTS ( SELECT 1
   FROM user_roles ur_t
  WHERE ((ur_t.user_id = profiles.user_id) AND (ur_t.role = 'teacher'::app_role) AND (ur_t.revoked_at IS NULL)))))
  -- new: parent viewing their own linked children's profiles
  OR (EXISTS ( SELECT 1
   FROM (public.parent_profiles pp
     JOIN public.parent_students ps ON (ps.parent_id = pp.id)
     JOIN public.students s ON (s.id = ps.student_id AND s.deleted_at IS NULL))
  WHERE (pp.user_id = auth.uid() AND pp.deleted_at IS NULL AND s.user_id = profiles.user_id)))
);
