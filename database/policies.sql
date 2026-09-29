-- Extracted from a full local replay of database/migrations (PostgreSQL 17 + pgvector + pg_cron).
-- Reference only: migrations/ is the executable source. Objects from failed migrations are absent — see REPLAY_REPORT.md.

CREATE POLICY "Vice deans can view profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'vice_dean'::public.app_role));

ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;

CREATE POLICY academic_years_admin_all ON public.academic_years TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

CREATE POLICY academic_years_select_all ON public.academic_years FOR SELECT TO authenticated USING (true);

ALTER TABLE public.active_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY active_devices_admin ON public.active_devices TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY ad_manage_rector ON public.authority_delegations TO authenticated USING (((granted_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role]))) WITH CHECK (((granted_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role])));

CREATE POLICY ad_select_own ON public.authority_delegations FOR SELECT TO authenticated USING (((granted_by = auth.uid()) OR (delegate_user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role])));

ALTER TABLE public.ai_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_logs_admin ON public.ai_logs TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY ai_logs_rector_library_select ON public.ai_logs FOR SELECT TO authenticated USING (((operation = 'library_chat'::text) AND public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role])));

ALTER TABLE public.ai_moderation_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_moderation_flags_admin ON public.ai_moderation_flags TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.ai_prompt_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_prompt_versions_admin ON public.ai_prompt_versions TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.ai_response_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_response_cache_admin ON public.ai_response_cache TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY ann_modify ON public.announcements TO authenticated USING (((author_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (author_id = auth.uid())));

CREATE POLICY ann_select ON public.announcements FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND ((is_published = true) OR (author_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]))));

ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.api_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY api_logs_admin ON public.api_logs TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;

CREATE POLICY applicants_insert ON public.applicants FOR INSERT TO authenticated WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = applicants.desired_faculty_id))))));

CREATE POLICY applicants_select ON public.applicants FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = applicants.desired_faculty_id))))));

CREATE POLICY ar_modify ON public.archive_records TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY ar_select ON public.archive_records FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role]));

ALTER TABLE public.archive_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY arr_insert_own ON public.announcement_reads FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

CREATE POLICY arr_select ON public.announcement_reads FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.announcements a
  WHERE ((a.id = announcement_reads.announcement_id) AND (a.author_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])));

CREATE POLICY arr_update_own ON public.announcement_reads FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY assets_admin ON public.assets TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY assets_rector_select ON public.assets FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role]));

CREATE POLICY att_modify ON public.attendance TO authenticated USING (((EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = attendance.lesson_instance_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role]))) WITH CHECK (((EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = attendance.lesson_instance_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role])));

CREATE POLICY att_select ON public.attendance FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR (EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = attendance.lesson_instance_id) AND (sl.teacher_id = auth.uid()))))));

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_insert_own ON public.audit_logs FOR INSERT TO authenticated WITH CHECK ((actor_id = auth.uid()));

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

CREATE POLICY "auth read geo points" ON public.dorm_geo_points FOR SELECT TO authenticated USING (true);

ALTER TABLE public.authority_delegations ENABLE ROW LEVEL SECURITY;

CREATE POLICY bc_modify ON public.book_categories TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role]));

CREATE POLICY bc_select ON public.book_categories FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY bdl_insert ON public.book_download_logs FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

CREATE POLICY bdl_select ON public.book_download_logs FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY bk_modify ON public.books TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role]));

CREATE POLICY bk_select ON public.books FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND ((is_public = true) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role, 'teacher'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'rector'::public.app_role]))));

ALTER TABLE public.book_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.book_download_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;

CREATE POLICY cal_events_delete ON public.calendar_events FOR DELETE TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]) OR (created_by = auth.uid())));

CREATE POLICY cal_events_insert ON public.calendar_events FOR INSERT TO authenticated WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]) OR (created_by = auth.uid())));

CREATE POLICY cal_events_select ON public.calendar_events FOR SELECT TO authenticated USING (true);

CREATE POLICY cal_events_update ON public.calendar_events FOR UPDATE TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]) OR (created_by = auth.uid())));

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY cg_modify ON public.current_grades TO authenticated USING (((EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = current_grades.lesson_instance_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]))) WITH CHECK (((EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = current_grades.lesson_instance_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role])));

CREATE POLICY cg_select ON public.current_grades FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR (EXISTS ( SELECT 1
   FROM (public.lesson_instances li
     JOIN public.schedule_lessons sl ON ((sl.id = li.schedule_lesson_id)))
  WHERE ((li.id = current_grades.lesson_instance_id) AND (sl.teacher_id = auth.uid()))))));

CREATE POLICY ch_insert ON public.chats FOR INSERT TO authenticated WITH CHECK ((created_by = auth.uid()));

CREATE POLICY ch_select ON public.chats FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND (public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.chat_members cm
  WHERE ((cm.chat_id = cm.id) AND (cm.user_id = auth.uid())))))));

CREATE POLICY "change requests submitted by the lesson's teacher or a manager" ON public.schedule_change_requests FOR INSERT TO authenticated WITH CHECK (((requested_by = auth.uid()) AND ((EXISTS ( SELECT 1
   FROM public.schedule_lessons sl
  WHERE ((sl.id = schedule_change_requests.schedule_lesson_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'vice_dean'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role, 'registrar'::public.app_role]))));

CREATE POLICY "change requests visible to requester and faculty managers" ON public.schedule_change_requests FOR SELECT TO authenticated USING (((requested_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM ((public.schedule_lessons sl
     JOIN public.groups g ON ((g.id = sl.group_id)))
     JOIN public.user_roles ur ON (((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['vice_dean'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role, 'registrar'::public.app_role])) AND (ur.faculty_id = g.faculty_id))))
  WHERE (sl.id = schedule_change_requests.schedule_lesson_id)))));

ALTER TABLE public.chat_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.check_approval_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY check_approval_history_insert ON public.check_approval_history FOR INSERT TO authenticated WITH CHECK (((changed_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = ANY (ARRAY['vice_dean'::public.app_role, 'super_admin'::public.app_role])) AND (ur.revoked_at IS NULL))))));

CREATE POLICY check_approval_history_insert_registrar_dean ON public.check_approval_history FOR INSERT TO authenticated WITH CHECK (((changed_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role, 'dean'::public.app_role])));

CREATE POLICY check_approval_history_select ON public.check_approval_history FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.check_submissions cs
  WHERE ((cs.id = check_approval_history.check_submission_id) AND ((cs.submitted_by = auth.uid()) OR (EXISTS ( SELECT 1
           FROM public.user_roles ur
          WHERE ((ur.user_id = auth.uid()) AND (ur.role = ANY (ARRAY['vice_dean'::public.app_role, 'super_admin'::public.app_role])) AND (ur.faculty_id IN ( SELECT s.faculty_id
                   FROM (public.students s
                     JOIN public.check_submissions cs2 ON ((cs2.student_id = s.id)))
                  WHERE (cs2.id = check_approval_history.check_submission_id))) AND (ur.revoked_at IS NULL)))))))));

CREATE POLICY check_approval_history_select_registrar_dean ON public.check_approval_history FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role, 'dean'::public.app_role]));

ALTER TABLE public.check_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY check_submissions_admin ON public.check_submissions TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'super_admin'::public.app_role) AND (ur.revoked_at IS NULL)))));

CREATE POLICY check_submissions_insert_student ON public.check_submissions FOR INSERT TO authenticated WITH CHECK ((submitted_by = auth.uid()));

CREATE POLICY check_submissions_select_registrar_dean ON public.check_submissions FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY check_submissions_select_student ON public.check_submissions FOR SELECT TO authenticated USING ((submitted_by = auth.uid()));

CREATE POLICY check_submissions_select_vice_dean ON public.check_submissions FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'vice_dean'::public.app_role) AND (ur.faculty_id IN ( SELECT s.faculty_id
           FROM public.students s
          WHERE (s.id = check_submissions.student_id))) AND (ur.revoked_at IS NULL)))));

CREATE POLICY check_submissions_update_registrar_dean ON public.check_submissions FOR UPDATE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role, 'dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY check_submissions_update_student ON public.check_submissions FOR UPDATE TO authenticated USING (((submitted_by = auth.uid()) AND ((status)::text = 'submitted'::text)));

CREATE POLICY check_submissions_update_vice_dean ON public.check_submissions FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'vice_dean'::public.app_role) AND (ur.faculty_id IN ( SELECT s.faculty_id
           FROM public.students s
          WHERE (s.id = check_submissions.student_id))) AND (ur.revoked_at IS NULL)))));

ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY classrooms_admin_modify ON public.classrooms TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = classrooms.faculty_id)))))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = classrooms.faculty_id))))));

CREATE POLICY classrooms_select_authenticated ON public.classrooms FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY cm_insert ON public.chat_members FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chats c
  WHERE ((c.id = chat_members.chat_id) AND ((c.created_by = auth.uid()) OR public.current_user_is_super_admin())))));

CREATE POLICY cm_select ON public.chat_members FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.chat_members cm2
  WHERE ((cm2.chat_id = cm2.chat_id) AND (cm2.user_id = auth.uid()))))));

ALTER TABLE public.complaint_replies ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

CREATE POLICY complaints_insert ON public.complaints FOR INSERT TO authenticated WITH CHECK ((submitter_id = auth.uid()));

CREATE POLICY complaints_select ON public.complaints FOR SELECT TO authenticated USING (((submitter_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR ((category = 'dormitory'::text) AND public.has_any_role(auth.uid(), ARRAY['dormitory_manager'::public.app_role])) OR ((category = 'library'::text) AND public.has_any_role(auth.uid(), ARRAY['librarian'::public.app_role])) OR ((category = 'academic'::text) AND public.has_any_role(auth.uid(), ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]))));

CREATE POLICY complaints_update_admin ON public.complaints FOR UPDATE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

ALTER TABLE public.contract_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_modify ON public.curriculum_plans TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY cp_select ON public.curriculum_plans FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY cr_insert_rector_note ON public.complaint_replies FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY cr_insert_submitter ON public.complaint_replies FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND (NOT is_internal_note) AND (EXISTS ( SELECT 1
   FROM public.complaints c
  WHERE ((c.id = complaint_replies.complaint_id) AND (c.submitter_id = auth.uid()))))));

CREATE POLICY cr_select ON public.complaint_replies FOR SELECT TO authenticated USING ((((NOT is_internal_note) AND (EXISTS ( SELECT 1
   FROM public.complaints c
  WHERE ((c.id = complaint_replies.complaint_id) AND (c.submitter_id = auth.uid()))))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.complaints c
  WHERE ((c.id = complaint_replies.complaint_id) AND (((c.category = 'dormitory'::text) AND public.has_any_role(auth.uid(), ARRAY['dormitory_manager'::public.app_role])) OR ((c.category = 'library'::text) AND public.has_any_role(auth.uid(), ARRAY['librarian'::public.app_role])) OR ((c.category = 'academic'::text) AND public.has_any_role(auth.uid(), ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]))))))));

CREATE POLICY cs_modify ON public.curriculum_subjects TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY cs_select ON public.curriculum_subjects FOR SELECT TO authenticated USING (true);

CREATE POLICY csh_insert ON public.contract_status_history FOR INSERT TO authenticated WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY csh_select ON public.contract_status_history FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.student_contracts sc
  WHERE ((sc.id = contract_status_history.contract_id) AND (public.user_can_view_student(sc.student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]))))));

ALTER TABLE public.current_grades ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.curriculum_plans ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.curriculum_subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY da_modify ON public.dorm_applications FOR UPDATE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY da_select ON public.dorm_applications FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'curator'::public.app_role])));

CREATE POLICY da_student_insert ON public.dorm_applications FOR INSERT TO authenticated WITH CHECK (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = dorm_applications.student_id) AND (s.user_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])));

CREATE POLICY dah_select ON public.dorm_application_history FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.dorm_applications a
  WHERE ((a.id = dorm_application_history.application_id) AND public.user_can_view_student(a.student_id))))));

CREATE POLICY dalloc_modify ON public.dorm_allocations TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY dalloc_select ON public.dorm_allocations FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role])));

ALTER TABLE public.data_export_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY data_export_jobs_admin ON public.data_export_jobs TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.data_export_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY data_export_schedules_admin ON public.data_export_schedules TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.data_import_dataset_meta ENABLE ROW LEVEL SECURITY;

CREATE POLICY data_import_dataset_meta_admin ON public.data_import_dataset_meta TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.data_import_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY data_import_jobs_admin ON public.data_import_jobs TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY db_modify ON public.dorm_beds TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY db_select ON public.dorm_beds FOR SELECT TO authenticated USING (true);

CREATE POLICY dc_insert ON public.discipline_cases FOR INSERT TO authenticated WITH CHECK (((reported_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role, 'registrar'::public.app_role])));

CREATE POLICY dc_select ON public.discipline_cases FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR public.user_can_view_student(student_id)));

CREATE POLICY dc_update ON public.discipline_cases FOR UPDATE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]));

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY departments_admin_modify ON public.departments TO authenticated USING ((public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = departments.faculty_id)))))) WITH CHECK ((public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = departments.faculty_id))))));

CREATE POLICY departments_select_authenticated ON public.departments FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

ALTER TABLE public.discipline_cases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dorm staff insert decisions" ON public.dorm_review_decisions FOR INSERT TO authenticated WITH CHECK (((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()) AND (actor_id = auth.uid())));

CREATE POLICY "dorm staff manage geo points" ON public.dorm_geo_points TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin())) WITH CHECK ((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()));

CREATE POLICY "dorm staff read decisions" ON public.dorm_review_decisions FOR SELECT TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY "dorm staff read geo resolutions" ON public.dorm_geo_resolutions FOR SELECT TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY "dorm staff read policies" ON public.dorm_priority_policies FOR SELECT TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY "dorm staff read scores" ON public.dorm_application_scores FOR SELECT TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY "dorm staff write policies" ON public.dorm_priority_policies TO authenticated USING ((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin())) WITH CHECK ((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()));

ALTER TABLE public.dorm_allocations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_application_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_application_scores ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_applications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_beds ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_geo_points ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_geo_resolutions ENABLE ROW LEVEL SECURITY;

CREATE POLICY dorm_modify ON public.dormitories TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role, 'rector'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role, 'rector'::public.app_role]));

ALTER TABLE public.dorm_payment_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_priority_policies ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_review_decisions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dorm_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY dorm_select ON public.dormitories FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY dorm_staff_view_groups ON public.groups FOR SELECT TO authenticated USING ((public.is_dorm_staff(auth.uid()) AND (deleted_at IS NULL)));

CREATE POLICY dorm_staff_view_student_profiles ON public.profiles FOR SELECT TO authenticated USING (public.is_dorm_staff(auth.uid()));

CREATE POLICY dorm_staff_view_students ON public.students FOR SELECT TO authenticated USING (public.is_dorm_staff(auth.uid()));

ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;

CREATE POLICY dpl_modify ON public.dorm_payment_logs TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY dpl_select ON public.dorm_payment_logs FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.dorm_allocations da
  WHERE ((da.id = dorm_payment_logs.allocation_id) AND public.user_can_view_student(da.student_id))))));

CREATE POLICY dr_modify ON public.dorm_rooms TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY dr_select ON public.dorm_rooms FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY drm_modify ON public.dorm_rooms TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dormitory_manager'::public.app_role]));

CREATE POLICY drm_select ON public.dorm_rooms FOR SELECT TO authenticated USING (true);

CREATE POLICY ep_modify ON public.exam_proctors TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY ep_select ON public.exam_proctors FOR SELECT TO authenticated USING (true);

CREATE POLICY eprot_modify ON public.exam_protocols TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY eprot_select ON public.exam_protocols FOR SELECT TO authenticated USING (true);

CREATE POLICY er_modify ON public.exam_results TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.exams e
  WHERE ((e.id = exam_results.exam_id) AND (e.examiner_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.exam_proctors ep
  WHERE ((ep.exam_id = exam_results.exam_id) AND (ep.teacher_id = auth.uid()) AND (ep.role = ANY (ARRAY['chair'::text, 'secretary'::text]))))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM public.exams e
  WHERE ((e.id = exam_results.exam_id) AND (e.examiner_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.exam_proctors ep
  WHERE ((ep.exam_id = exam_results.exam_id) AND (ep.teacher_id = auth.uid()) AND (ep.role = ANY (ARRAY['chair'::text, 'secretary'::text])))))));

CREATE POLICY er_select ON public.exam_results FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR (EXISTS ( SELECT 1
   FROM public.exams e
  WHERE ((e.id = exam_results.exam_id) AND (e.examiner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.exam_proctors ep
  WHERE ((ep.exam_id = exam_results.exam_id) AND (ep.teacher_id = auth.uid()))))));

CREATE POLICY ex_modify ON public.exams TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY ex_select ON public.exams FOR SELECT TO authenticated USING (true);

ALTER TABLE public.exam_proctors ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.exam_protocols ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;

CREATE POLICY faculties_admin_modify ON public.faculties TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY faculties_select_authenticated ON public.faculties FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

ALTER TABLE public.final_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY fr_modify ON public.final_results TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'exam_manager'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY fr_select ON public.final_results FOR SELECT TO authenticated USING (public.user_can_view_student(student_id));

ALTER TABLE public.governance_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY gr_insert_rector ON public.governance_requests FOR INSERT TO authenticated WITH CHECK (((requested_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role])));

CREATE POLICY gr_review_super_admin ON public.governance_requests FOR UPDATE TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY gr_select ON public.governance_requests FOR SELECT TO authenticated USING (((requested_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY gr_update_own_pending ON public.governance_requests FOR UPDATE TO authenticated USING (((requested_by = auth.uid()) AND (status = 'pending'::text) AND public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role]))) WITH CHECK (((requested_by = auth.uid()) AND (status = 'rejected'::text)));

ALTER TABLE public.group_schedule_configs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY groups_admin_modify ON public.groups TO authenticated USING ((public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = groups.faculty_id)))))) WITH CHECK ((public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = groups.faculty_id))))));

CREATE POLICY groups_select_authenticated ON public.groups FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY hw_insert_curator ON public.homework_assignments FOR INSERT TO authenticated WITH CHECK ((group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)));

CREATE POLICY hw_modify ON public.homework_assignments TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]))) WITH CHECK (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role])));

CREATE POLICY hw_select ON public.homework_assignments FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role]) OR ((status = 'published'::public.homework_status) AND (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.group_id = homework_assignments.group_id) AND ((s.user_id = auth.uid()) OR public.user_can_view_student(s.id)))
 LIMIT 1)))));

CREATE POLICY hw_update_curator ON public.homework_assignments FOR UPDATE TO authenticated USING (((teacher_id = auth.uid()) OR (group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids))));

CREATE POLICY hws_modify ON public.homework_submissions TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = homework_submissions.student_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.homework_assignments ha
  WHERE ((ha.id = homework_submissions.homework_id) AND (ha.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role])));

CREATE POLICY hws_select ON public.homework_submissions FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR (EXISTS ( SELECT 1
   FROM public.homework_assignments ha
  WHERE ((ha.id = homework_submissions.homework_id) AND (ha.teacher_id = auth.uid()))))));

CREATE POLICY le_modify ON public.ledger_entries TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY le_select ON public.ledger_entries FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.student_contracts sc
  WHERE ((sc.id = ledger_entries.contract_id) AND (public.user_can_view_student(sc.student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'rector'::public.app_role]))))));

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lesson_instances ENABLE ROW LEVEL SECURITY;

CREATE POLICY li_modify ON public.lesson_instances TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.schedule_lessons sl
  WHERE ((sl.id = lesson_instances.schedule_lesson_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]))) WITH CHECK (((EXISTS ( SELECT 1
   FROM public.schedule_lessons sl
  WHERE ((sl.id = lesson_instances.schedule_lesson_id) AND (sl.teacher_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role])));

CREATE POLICY li_select ON public.lesson_instances FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.schedule_lessons sl
  WHERE ((sl.id = lesson_instances.schedule_lesson_id) AND ((sl.teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role]) OR (EXISTS ( SELECT 1
           FROM public.students s
          WHERE ((s.group_id = sl.group_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
           FROM public.user_roles ur
          WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'curator'::public.app_role) AND (ur.group_id = sl.group_id) AND (ur.revoked_at IS NULL)))))))));

ALTER TABLE public.live_session_answers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.live_session_participants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY live_sessions_select ON public.live_sessions FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]) OR public.is_live_session_participant(id, auth.uid())));

ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY login_history_admin ON public.login_history TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY lsa_select ON public.live_session_answers FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]) OR public.is_live_session_teacher(session_id, auth.uid())));

CREATE POLICY lsp_select ON public.live_session_participants FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]) OR public.is_live_session_teacher(session_id, auth.uid()) OR public.is_live_session_participant(session_id, auth.uid())));

CREATE POLICY msg_insert ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (((sender_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.chat_members cm
  WHERE ((cm.chat_id = cm.chat_id) AND (cm.user_id = auth.uid()))))));

CREATE POLICY msg_select ON public.chat_messages FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.chat_members cm
  WHERE ((cm.chat_id = cm.chat_id) AND (cm.user_id = auth.uid())))) OR public.current_user_is_super_admin()));

CREATE POLICY msg_update ON public.chat_messages FOR UPDATE TO authenticated USING ((sender_id = auth.uid()));

CREATE POLICY nb_modify ON public.nb_records TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role]));

ALTER TABLE public.nb_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY nb_select ON public.nb_records FOR SELECT TO authenticated USING (public.user_can_view_student(student_id));

CREATE POLICY notif_select ON public.notifications FOR SELECT TO authenticated USING ((user_id = auth.uid()));

CREATE POLICY notif_update ON public.notifications FOR UPDATE TO authenticated USING ((user_id = auth.uid()));

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "optimizer runs read by schedule viewers" ON public.schedule_optimizer_runs FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]));

CREATE POLICY "optimizer runs written by schedule managers" ON public.schedule_optimizer_runs FOR INSERT TO authenticated WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['vice_dean'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role, 'registrar'::public.app_role])) AND (ur.faculty_id = schedule_optimizer_runs.faculty_id))))));

ALTER TABLE public.parent_profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.parent_students ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payroll_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY payroll_entries_admin ON public.payroll_entries TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY pd_modify ON public.person_documents TO authenticated USING (((user_id = auth.uid()) OR public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = person_documents.user_id) AND (s.deleted_at IS NULL) AND ((s.group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)) OR public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role]))))))) WITH CHECK (((user_id = auth.uid()) OR public.current_user_is_super_admin() OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = person_documents.user_id) AND (s.deleted_at IS NULL) AND ((s.group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)) OR public.has_any_role(auth.uid(), ARRAY['registrar'::public.app_role])))))));

CREATE POLICY pd_select ON public.person_documents FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = person_documents.user_id) AND (s.deleted_at IS NULL) AND (s.group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)))))));

ALTER TABLE public.person_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY pp_modify ON public.parent_profiles TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]))) WITH CHECK (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])));

CREATE POLICY pp_select ON public.parent_profiles FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'curator'::public.app_role])));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_delete_admin ON public.profiles FOR DELETE TO authenticated USING (public.current_user_is_super_admin());

CREATE POLICY profiles_insert_admin ON public.profiles FOR INSERT TO authenticated WITH CHECK ((public.current_user_is_super_admin() OR (auth.uid() = user_id)));

CREATE POLICY profiles_modify ON public.profiles TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]))) WITH CHECK (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role])));

CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'academic_council'::public.app_role, 'exam_manager'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id IS NOT NULL) AND (ur.faculty_id = ( SELECT s.faculty_id
           FROM public.students s
          WHERE (s.user_id = profiles.user_id)
         LIMIT 1))))) OR (EXISTS ( SELECT 1
   FROM (public.user_roles ur
     JOIN public.teacher_profiles tp ON ((tp.user_id = profiles.user_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id IS NOT NULL) AND (ur.faculty_id = tp.faculty_id) AND (tp.deleted_at IS NULL)))) OR (EXISTS ( SELECT 1
   FROM (public.user_roles ur
     JOIN public.teacher_profiles tp ON ((tp.user_id = profiles.user_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = 'head_of_department'::public.app_role) AND (ur.department_id IS NOT NULL) AND (ur.department_id = tp.department_id) AND (tp.deleted_at IS NULL)))) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur_me
  WHERE ((ur_me.user_id = auth.uid()) AND (ur_me.role = 'curator'::public.app_role) AND (ur_me.revoked_at IS NULL) AND (EXISTS ( SELECT 1
           FROM public.students s
          WHERE ((s.user_id = profiles.user_id) AND (s.group_id = ur_me.group_id))))))) OR (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.teacher_loads tl ON (((tl.group_id = s.group_id) AND (tl.teacher_id = auth.uid()))))
  WHERE ((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL))))));

CREATE POLICY profiles_update_curator_group ON public.profiles FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL) AND (s.group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = profiles.user_id) AND (s.deleted_at IS NULL) AND (s.group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids))))));

CREATE POLICY profiles_update_own_or_admin ON public.profiles FOR UPDATE TO authenticated USING (((auth.uid() = user_id) OR public.current_user_is_super_admin()));

CREATE POLICY ps_modify ON public.parent_students TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY ps_select ON public.parent_students FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'curator'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.parent_profiles pp
  WHERE ((pp.id = parent_students.parent_id) AND (pp.user_id = auth.uid())))) OR public.user_can_view_student(student_id)));

CREATE POLICY qa_insert ON public.quiz_attempts FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = quiz_attempts.student_id) AND (s.user_id = auth.uid())))));

CREATE POLICY qa_select ON public.quiz_attempts FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = quiz_attempts.student_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.quiz_sets qs
  WHERE ((qs.id = quiz_attempts.quiz_set_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role]))))) OR public.user_can_view_student(student_id)));

CREATE POLICY qa_update ON public.quiz_attempts FOR UPDATE TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = quiz_attempts.student_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.quiz_sets qs
  WHERE ((qs.id = quiz_attempts.quiz_set_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])))))));

CREATE POLICY qaa_modify ON public.quiz_attempt_answers TO authenticated USING (((EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.students s ON ((s.id = att.student_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND (s.user_id = auth.uid()) AND (att.status = 'in_progress'::public.quiz_attempt_status)))) OR (EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.quiz_sets qs ON ((qs.id = att.quiz_set_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]))))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.students s ON ((s.id = att.student_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.quiz_sets qs ON ((qs.id = att.quiz_set_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])))))));

CREATE POLICY qaa_select ON public.quiz_attempt_answers FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.students s ON ((s.id = att.student_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM (public.quiz_attempts att
     JOIN public.quiz_sets qs ON ((qs.id = att.quiz_set_id)))
  WHERE ((att.id = quiz_attempt_answers.attempt_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role])))))));

CREATE POLICY qsq_modify ON public.quiz_set_questions TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.quiz_sets qs
  WHERE ((qs.id = quiz_set_questions.quiz_set_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.quiz_sets qs
  WHERE ((qs.id = quiz_set_questions.quiz_set_id) AND ((qs.created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]))))));

CREATE POLICY qsq_select ON public.quiz_set_questions FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.quiz_sets qs
  WHERE (qs.id = quiz_set_questions.quiz_set_id))));

ALTER TABLE public.quiz_attempt_answers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.quiz_set_questions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.quiz_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY quiz_sets_delete ON public.quiz_sets FOR DELETE TO authenticated USING (((created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])));

CREATE POLICY quiz_sets_insert ON public.quiz_sets FOR INSERT TO authenticated WITH CHECK (((created_by = auth.uid()) AND public.has_any_role(auth.uid(), ARRAY['teacher'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role, 'super_admin'::public.app_role])));

CREATE POLICY quiz_sets_select ON public.quiz_sets FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND ((created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role]) OR ((status = ANY (ARRAY['published'::public.quiz_set_status, 'ready'::public.quiz_set_status])) AND (group_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.user_id = auth.uid()) AND (s.group_id = quiz_sets.group_id) AND (s.deleted_at IS NULL))))) OR (EXISTS ( SELECT 1
   FROM (public.user_roles ur
     JOIN public.groups g ON ((g.id = quiz_sets.group_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'curator'::public.app_role])) AND ((ur.faculty_id = g.faculty_id) OR (ur.group_id = g.id))))))));

CREATE POLICY quiz_sets_update ON public.quiz_sets FOR UPDATE TO authenticated USING (((created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]))) WITH CHECK (((created_by = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role])));

CREATE POLICY ralt_modify ON public.risk_alerts TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY ralt_select ON public.risk_alerts FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'curator'::public.app_role])));

ALTER TABLE public.rating_periods ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "requester withdraws own pending change request" ON public.schedule_change_requests FOR DELETE TO authenticated USING (((requested_by = auth.uid()) AND (status = 'pending'::text)));

ALTER TABLE public.risk_alerts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.risk_scores ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.role_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY role_changes_admin ON public.role_changes TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY role_permissions_manage ON public.role_permissions TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]));

CREATE POLICY role_permissions_select ON public.role_permissions FOR SELECT TO authenticated USING (true);

CREATE POLICY rp_modify ON public.rating_periods TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY rp_select ON public.rating_periods FOR SELECT TO authenticated USING (true);

CREATE POLICY rsk_modify ON public.risk_scores TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY rsk_select ON public.risk_scores FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'curator'::public.app_role])));

CREATE POLICY rt_modify ON public.ratings TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role]))) WITH CHECK (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role])));

CREATE POLICY rt_select ON public.ratings FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR (teacher_id = auth.uid())));

CREATE POLICY sc_modify ON public.student_contracts TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY sc_select ON public.student_contracts FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'exam_manager'::public.app_role])));

CREATE POLICY "schedule configs managed by admins and deans" ON public.group_schedule_configs TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY "schedule configs read by schedule managers" ON public.group_schedule_configs FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.group_id = group_schedule_configs.group_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM ((public.parent_students ps
     JOIN public.students s ON ((s.id = ps.student_id)))
     JOIN public.parent_profiles pp ON ((pp.id = ps.parent_id)))
  WHERE ((s.group_id = group_schedule_configs.group_id) AND (pp.user_id = auth.uid()))))));

CREATE POLICY "schedule versions managed by admins and deans" ON public.schedule_versions TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY "schedule versions read by schedule viewers" ON public.schedule_versions FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.group_id = schedule_versions.group_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM ((public.parent_students ps
     JOIN public.students s ON ((s.id = ps.student_id)))
     JOIN public.parent_profiles pp ON ((pp.id = ps.parent_id)))
  WHERE ((s.group_id = schedule_versions.group_id) AND (pp.user_id = auth.uid()))))));

ALTER TABLE public.schedule_change_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.schedule_lessons ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.schedule_optimizer_runs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.schedule_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "scheduling rules managed by own faculty dean vice_dean" ON public.scheduling_rules TO authenticated USING (((faculty_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = scheduling_rules.faculty_id)))))) WITH CHECK (((faculty_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = scheduling_rules.faculty_id))))));

CREATE POLICY "scheduling rules managed by super admin" ON public.scheduling_rules TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]));

CREATE POLICY "scheduling rules read by schedule viewers" ON public.scheduling_rules FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]));

ALTER TABLE public.scheduling_rules ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;

CREATE POLICY scholarships_admin ON public.scholarships TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY sd_delete ON public.student_documents FOR DELETE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY sd_insert ON public.student_documents FOR INSERT TO authenticated WITH CHECK (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = student_documents.student_id) AND (s.user_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])));

CREATE POLICY sd_select ON public.student_documents FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = student_documents.student_id) AND (s.user_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]) OR public.is_dorm_staff(auth.uid()) OR (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.user_roles ur ON (((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = 'curator'::public.app_role) AND (ur.group_id = s.group_id))))
  WHERE (s.id = student_documents.student_id))) OR (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.user_roles ur ON (((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = 'dean'::public.app_role) AND (ur.faculty_id = s.faculty_id))))
  WHERE (s.id = student_documents.student_id))) OR ((intake_request_id IS NOT NULL) AND public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]))));

CREATE POLICY sd_update ON public.student_documents FOR UPDATE TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY security_events_admin ON public.security_events TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;

CREATE POLICY semesters_admin_all ON public.semesters TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

CREATE POLICY semesters_select_all ON public.semesters FOR SELECT TO authenticated USING (true);

CREATE POLICY sfi_modify ON public.student_family_info TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY sfi_select ON public.student_family_info FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = student_family_info.student_id) AND (s.user_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]) OR public.is_dorm_staff(auth.uid()) OR (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.user_roles ur ON (((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = 'curator'::public.app_role) AND (ur.group_id = s.group_id))))
  WHERE (s.id = student_family_info.student_id))) OR (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.user_roles ur ON (((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = 'dean'::public.app_role) AND (ur.faculty_id = s.faculty_id))))
  WHERE (s.id = student_family_info.student_id)))));

CREATE POLICY sir_modify ON public.student_intake_requests TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY sir_select ON public.student_intake_requests FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY sl_modify ON public.schedule_lessons TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY sl_select ON public.schedule_lessons FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'registrar'::public.app_role, 'head_of_department'::public.app_role, 'exam_manager'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.group_id = schedule_lessons.group_id) AND (s.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'curator'::public.app_role) AND (ur.group_id = schedule_lessons.group_id) AND (ur.revoked_at IS NULL))))));

CREATE POLICY so_modify ON public.student_orders TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY so_select ON public.student_orders FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])));

CREATE POLICY ss_modify ON public.system_settings TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY ss_modify_rector_academic_policy ON public.system_settings FOR UPDATE TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role]) AND (key = ANY (ARRAY['registration_open'::text, 'nb_threshold_pct'::text, 'exam_block_unverified_contract'::text, 'rector_approval_required'::text])))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['rector'::public.app_role]) AND (key = ANY (ARRAY['registration_open'::text, 'nb_threshold_pct'::text, 'exam_block_unverified_contract'::text, 'rector_approval_required'::text]))));

CREATE POLICY ss_select ON public.system_settings FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

CREATE POLICY st_modify ON public.strategic_targets TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]));

CREATE POLICY st_select ON public.strategic_targets FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]));

ALTER TABLE public.strategic_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student reads own score" ON public.dorm_application_scores FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (public.dorm_applications a
     JOIN public.students s ON ((s.id = a.student_id)))
  WHERE ((a.id = dorm_application_scores.application_id) AND (s.user_id = auth.uid())))));

ALTER TABLE public.student_contracts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.student_family_info ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_family_info_modify ON public.student_family_info TO authenticated USING (((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]))) WITH CHECK (((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role])));

ALTER TABLE public.student_intake_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.student_orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY students_modify ON public.students TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY students_select ON public.students FOR SELECT TO authenticated USING (public.user_can_view_student(id));

CREATE POLICY students_update_curator_group ON public.students FOR UPDATE TO authenticated USING (((deleted_at IS NULL) AND (group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids)))) WITH CHECK (((deleted_at IS NULL) AND (group_id IN ( SELECT public.curator_group_ids(auth.uid()) AS curator_group_ids))));

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY subjects_admin_modify ON public.subjects TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM (public.user_roles ur
     JOIN public.departments d ON ((d.id = subjects.department_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (((ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = d.faculty_id)) OR ((ur.role = 'head_of_department'::public.app_role) AND (ur.department_id = subjects.department_id)))))))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM (public.user_roles ur
     JOIN public.departments d ON ((d.id = subjects.department_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (((ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = d.faculty_id)) OR ((ur.role = 'head_of_department'::public.app_role) AND (ur.department_id = subjects.department_id))))))));

CREATE POLICY subjects_select ON public.subjects FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY syl_ai_insert ON public.syllabus_ai_runs FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

CREATE POLICY syl_ai_select ON public.syllabus_ai_runs FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role, 'dean'::public.app_role])));

CREATE POLICY syl_ai_update ON public.syllabus_ai_runs FOR UPDATE TO authenticated USING ((user_id = auth.uid()));

CREATE POLICY syll_modify ON public.syllabi TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.teacher_loads tl
  WHERE ((tl.id = syllabi.teacher_load_id) AND (tl.teacher_id = auth.uid()) AND (tl.status = 'confirmed'::public.assignment_status)))))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.teacher_loads tl
  WHERE ((tl.id = syllabi.teacher_load_id) AND (tl.teacher_id = auth.uid()))))));

CREATE POLICY syll_select ON public.syllabi FOR SELECT TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.teacher_loads tl
  WHERE ((tl.id = syllabi.teacher_load_id) AND (tl.teacher_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (ur.role = ANY (ARRAY['student'::public.app_role, 'curator'::public.app_role])) AND (ur.group_id = syllabi.group_id))))));

ALTER TABLE public.syllabi ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.syllabus_ai_runs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY sytop_modify ON public.syllabus_topics TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.syllabi s
  WHERE ((s.id = syllabus_topics.syllabus_id) AND (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR (EXISTS ( SELECT 1
           FROM public.teacher_loads tl
          WHERE ((tl.id = s.teacher_load_id) AND (tl.teacher_id = auth.uid())))))))));

CREATE POLICY sytop_select ON public.syllabus_topics FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.syllabi s
  WHERE ((s.id = syllabus_topics.syllabus_id) AND (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'academic_council'::public.app_role]) OR (EXISTS ( SELECT 1
           FROM public.teacher_loads tl
          WHERE ((tl.id = s.teacher_load_id) AND (tl.teacher_id = auth.uid())))) OR true)))));

CREATE POLICY ta_select ON public.test_attempts FOR SELECT TO authenticated USING ((public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.tests t
  WHERE ((t.id = test_attempts.test_id) AND (t.teacher_id = auth.uid()))))));

CREATE POLICY ta_student_insert ON public.test_attempts FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = test_attempts.student_id) AND (s.user_id = auth.uid())))));

CREATE POLICY ta_student_update ON public.test_attempts FOR UPDATE TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = test_attempts.student_id) AND (s.user_id = auth.uid())))) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])));

CREATE POLICY taw_modify ON public.teacher_awards TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_awards.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role]))))));

CREATE POLICY taw_select ON public.teacher_awards FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_awards.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]))))));

CREATE POLICY tbs_modify ON public.teacher_book_submissions TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role]))) WITH CHECK (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role])));

CREATE POLICY tbs_select ON public.teacher_book_submissions FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'librarian'::public.app_role, 'dean'::public.app_role, 'rector'::public.app_role])));

CREATE POLICY te_modify ON public.teacher_educations TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_educations.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role]))))));

CREATE POLICY te_select ON public.teacher_educations FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_educations.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role]))))));

ALTER TABLE public.teacher_awards ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_book_submissions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_educations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_experiences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_languages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_links ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_loads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_projects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_publications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teacher_skills ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.test_options ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY tests_modify ON public.tests TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'exam_manager'::public.app_role]));

CREATE POLICY tests_select ON public.tests FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.current_user_is_super_admin()));

CREATE POLICY tex_modify ON public.teacher_experiences TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_experiences.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'head_of_department'::public.app_role]))))));

CREATE POLICY tex_select ON public.teacher_experiences FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_experiences.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role]))))));

CREATE POLICY ti_modify ON public.transcript_items TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role]));

CREATE POLICY ti_select ON public.transcript_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.transcripts t
  WHERE ((t.id = transcript_items.transcript_id) AND public.user_can_view_student(t.student_id)))));

ALTER TABLE public.time_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY tl_admin_modify ON public.teacher_loads TO authenticated USING ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM ((public.user_roles ur
     JOIN public.subjects s ON ((s.id = teacher_loads.subject_id)))
     JOIN public.departments d ON ((d.id = s.department_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (((ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = d.faculty_id)) OR ((ur.role = 'head_of_department'::public.app_role) AND (ur.department_id = s.department_id)))))))) WITH CHECK ((public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM ((public.user_roles ur
     JOIN public.subjects s ON ((s.id = teacher_loads.subject_id)))
     JOIN public.departments d ON ((d.id = s.department_id)))
  WHERE ((ur.user_id = auth.uid()) AND (ur.revoked_at IS NULL) AND (((ur.role = ANY (ARRAY['dean'::public.app_role, 'vice_dean'::public.app_role])) AND (ur.faculty_id = d.faculty_id)) OR ((ur.role = 'head_of_department'::public.app_role) AND (ur.department_id = s.department_id))))))));

CREATE POLICY tl_select ON public.teacher_loads FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'academic_council'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]) OR (EXISTS ( SELECT 1
   FROM public.user_roles ur
  WHERE ((ur.user_id = auth.uid()) AND (ur.role = 'curator'::public.app_role) AND (ur.group_id = teacher_loads.group_id) AND (ur.revoked_at IS NULL))))));

CREATE POLICY tla_modify ON public.teacher_languages TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_languages.teacher_id) AND (tp.user_id = auth.uid())))));

CREATE POLICY tla_select ON public.teacher_languages FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_languages.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]))))));

CREATE POLICY tlk_modify ON public.teacher_links TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_links.teacher_id) AND (tp.user_id = auth.uid())))));

CREATE POLICY tlk_select ON public.teacher_links FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_links.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]))))));

CREATE POLICY to_modify ON public.test_options TO authenticated USING ((EXISTS ( SELECT 1
   FROM (public.test_questions tq
     JOIN public.tests t ON ((t.id = tq.test_id)))
  WHERE ((tq.id = test_options.question_id) AND ((t.teacher_id = auth.uid()) OR public.current_user_is_super_admin())))));

CREATE POLICY to_select ON public.test_options FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (public.test_questions tq
     JOIN public.tests t ON ((t.id = tq.test_id)))
  WHERE ((tq.id = test_options.question_id) AND ((t.teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]) OR ((t.status = 'active'::public.test_status) AND (EXISTS ( SELECT 1
           FROM public.students s
          WHERE ((s.group_id = t.group_id) AND (s.user_id = auth.uid()))))))))));

CREATE POLICY tp_modify ON public.teacher_profiles TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role]))) WITH CHECK (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role])));

CREATE POLICY tp_select ON public.teacher_profiles FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role])));

CREATE POLICY tpr_modify ON public.teacher_projects TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_projects.teacher_id) AND (tp.user_id = auth.uid())))));

CREATE POLICY tpr_select ON public.teacher_projects FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_projects.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role]))))));

CREATE POLICY tpub_modify ON public.teacher_publications TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_publications.teacher_id) AND (tp.user_id = auth.uid())))));

CREATE POLICY tpub_select ON public.teacher_publications FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_publications.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role]))))));

CREATE POLICY tq_modify ON public.test_questions TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.tests t
  WHERE ((t.id = test_questions.test_id) AND ((t.teacher_id = auth.uid()) OR public.current_user_is_super_admin())))));

CREATE POLICY tq_select ON public.test_questions FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.tests t
  WHERE ((t.id = test_questions.test_id) AND ((t.teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]) OR ((t.status = 'active'::public.test_status) AND (EXISTS ( SELECT 1
           FROM public.students s
          WHERE ((s.group_id = t.group_id) AND (s.user_id = auth.uid()))))))))));

CREATE POLICY tr_modify ON public.transcripts TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'registrar'::public.app_role, 'dean'::public.app_role]));

CREATE POLICY tr_select ON public.transcripts FOR SELECT TO authenticated USING (public.user_can_view_student(student_id));

ALTER TABLE public.transcript_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;

CREATE POLICY ts_modify ON public.time_slots TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role])) WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]));

CREATE POLICY ts_select ON public.time_slots FOR SELECT TO authenticated USING (true);

CREATE POLICY tsk_modify ON public.teacher_skills TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_skills.teacher_id) AND (tp.user_id = auth.uid())))));

CREATE POLICY tsk_select ON public.teacher_skills FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.teacher_profiles tp
  WHERE ((tp.id = teacher_skills.teacher_id) AND ((tp.user_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'rector'::public.app_role, 'dean'::public.app_role, 'head_of_department'::public.app_role, 'registrar'::public.app_role]))))));

CREATE POLICY tst_modify ON public.tests TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role]))) WITH CHECK (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role])));

CREATE POLICY tst_select ON public.tests FOR SELECT TO authenticated USING (((teacher_id = auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin'::public.app_role, 'test_center_admin'::public.app_role, 'dean'::public.app_role, 'vice_dean'::public.app_role]) OR ((status = 'active'::public.test_status) AND (EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.group_id = tests.group_id) AND (s.user_id = auth.uid())))))));

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_roles_admin_all ON public.user_roles TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

CREATE POLICY user_roles_dean_manage_curators ON public.user_roles TO authenticated USING (((role = 'curator'::public.app_role) AND (group_id IS NOT NULL) AND public.current_user_can_manage_curator_group(group_id))) WITH CHECK (((role = 'curator'::public.app_role) AND (group_id IS NOT NULL) AND public.current_user_can_manage_curator_group(group_id)));

CREATE POLICY user_roles_select_dept_scope ON public.user_roles FOR SELECT TO authenticated USING ((public.current_user_has_global_view() OR ((department_id IS NOT NULL) AND (department_id = ANY (public.current_user_dept_ids()))) OR ((faculty_id IS NOT NULL) AND (faculty_id = ANY (public.current_user_faculty_ids())))));

CREATE POLICY user_roles_select_own_or_admin ON public.user_roles FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.current_user_is_super_admin()));

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_sessions_admin ON public.user_sessions TO authenticated USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
