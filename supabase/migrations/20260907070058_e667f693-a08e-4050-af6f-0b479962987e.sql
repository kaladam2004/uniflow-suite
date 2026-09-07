
CREATE OR REPLACE FUNCTION public.can_view_profile_fast()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_dorm_staff(auth.uid())
      OR public.current_user_is_super_admin()
      OR public.has_any_role(auth.uid(), ARRAY['rector','registrar','academic_council','exam_manager']::public.app_role[])
$$;
REVOKE EXECUTE ON FUNCTION public.can_view_profile_fast() FROM anon;

DROP POLICY IF EXISTS "dorm_staff_view_student_profiles" ON public.profiles;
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
);

CREATE OR REPLACE FUNCTION public.current_user_can_view_curator_group(_group_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    public.is_dorm_staff(auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','academic_council','exam_manager','test_center_admin']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
        AND ur.role = 'curator'::public.app_role AND ur.group_id = _group_id
    )
    OR EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
       AND ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role]) AND ur.faculty_id = g.faculty_id
      WHERE g.id = _group_id AND g.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
       AND ur.role = 'head_of_department'::public.app_role AND ur.department_id = s.department_id
      WHERE s.group_id = _group_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.teacher_loads tl
      WHERE tl.teacher_id = auth.uid() AND tl.group_id = _group_id AND tl.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.user_id = auth.uid() AND s.group_id = _group_id AND s.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.parent_profiles pp
      JOIN public.parent_students ps ON ps.parent_id = pp.id
      JOIN public.students s ON s.id = ps.student_id
      WHERE pp.user_id = auth.uid() AND s.group_id = _group_id AND s.deleted_at IS NULL AND pp.deleted_at IS NULL
    );
$function$;
