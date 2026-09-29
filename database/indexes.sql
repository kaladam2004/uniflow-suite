-- Extracted from a full local replay of database/migrations (PostgreSQL 17 + pgvector + pg_cron).
-- Reference only: migrations/ is the executable source. Objects from failed migrations are absent — see REPLAY_REPORT.md.

CREATE UNIQUE INDEX dorm_policy_single_active ON public.dorm_priority_policies USING btree (is_active) WHERE is_active;

CREATE INDEX idx_active_devices_active ON public.active_devices USING btree (is_active);

CREATE INDEX idx_active_devices_ip ON public.active_devices USING btree (ip_address);

CREATE INDEX idx_active_devices_seen ON public.active_devices USING btree (last_seen DESC);

CREATE INDEX idx_active_devices_user ON public.active_devices USING btree (user_id);

CREATE INDEX idx_ai_logs_created ON public.ai_logs USING btree (created_at DESC);

CREATE INDEX idx_ai_logs_status ON public.ai_logs USING btree (status);

CREATE INDEX idx_ai_logs_user ON public.ai_logs USING btree (user_id);

CREATE INDEX idx_ai_mod_flags_created ON public.ai_moderation_flags USING btree (created_at DESC);

CREATE INDEX idx_ai_mod_flags_op ON public.ai_moderation_flags USING btree (source_operation);

CREATE INDEX idx_ai_prompt_versions_fn ON public.ai_prompt_versions USING btree (function_name);

CREATE INDEX idx_ai_response_cache_exp ON public.ai_response_cache USING btree (expires_at);

CREATE INDEX idx_ai_response_cache_op ON public.ai_response_cache USING btree (operation);

CREATE INDEX idx_api_logs_created ON public.api_logs USING btree (created_at DESC);

CREATE INDEX idx_api_logs_ip ON public.api_logs USING btree (ip_address);

CREATE INDEX idx_api_logs_status ON public.api_logs USING btree (status_code);

CREATE INDEX idx_api_logs_user ON public.api_logs USING btree (user_id);

CREATE INDEX idx_applicants_applied ON public.applicants USING btree (applied_at DESC);

CREATE INDEX idx_applicants_converted_student ON public.applicants USING btree (converted_student_id);

CREATE INDEX idx_applicants_faculty ON public.applicants USING btree (desired_faculty_id);

CREATE INDEX idx_applicants_status ON public.applicants USING btree (status);

CREATE INDEX idx_assets_category ON public.assets USING btree (category);

CREATE INDEX idx_assets_faculty ON public.assets USING btree (faculty_id);

CREATE INDEX idx_assets_status ON public.assets USING btree (status);

CREATE INDEX idx_audit_logs_actor ON public.audit_logs USING btree (actor_id);

CREATE INDEX idx_audit_logs_created ON public.audit_logs USING btree (created_at DESC);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs USING btree (entity_type, entity_id);

CREATE INDEX idx_cal_events_created ON public.calendar_events USING btree (created_by);

CREATE INDEX idx_cal_events_end ON public.calendar_events USING btree (end_at);

CREATE INDEX idx_cal_events_start ON public.calendar_events USING btree (start_at);

CREATE INDEX idx_cal_events_type ON public.calendar_events USING btree (type);

CREATE INDEX idx_check_approval_history_check_submission_id ON public.check_approval_history USING btree (check_submission_id);

CREATE INDEX idx_check_submissions_contract_id ON public.check_submissions USING btree (contract_id);

CREATE INDEX idx_check_submissions_created_at ON public.check_submissions USING btree (created_at DESC);

CREATE INDEX idx_check_submissions_status ON public.check_submissions USING btree (status);

CREATE INDEX idx_check_submissions_student_id ON public.check_submissions USING btree (student_id);

CREATE INDEX idx_data_export_jobs_created ON public.data_export_jobs USING btree (created_at DESC);

CREATE INDEX idx_data_export_schedules_next ON public.data_export_schedules USING btree (next_run_at) WHERE is_active;

CREATE INDEX idx_data_import_jobs_created ON public.data_import_jobs USING btree (created_at DESC);

CREATE INDEX idx_data_import_jobs_status ON public.data_import_jobs USING btree (status);

CREATE INDEX idx_departments_faculty ON public.departments USING btree (faculty_id);

CREATE INDEX idx_dorm_payment_logs_allocation ON public.dorm_payment_logs USING btree (allocation_id);

CREATE INDEX idx_dorm_payment_logs_payment_date ON public.dorm_payment_logs USING btree (payment_date DESC);

CREATE INDEX idx_group_schedule_configs_group_semester ON public.group_schedule_configs USING btree (group_id, semester_id);

CREATE INDEX idx_group_schedule_configs_shift ON public.group_schedule_configs USING btree (shift);

CREATE INDEX idx_groups_faculty ON public.groups USING btree (faculty_id);

CREATE INDEX idx_live_sessions_code ON public.live_sessions USING btree (session_code);

CREATE INDEX idx_live_sessions_teacher ON public.live_sessions USING btree (teacher_id);

CREATE INDEX idx_login_history_created ON public.login_history USING btree (created_at DESC);

CREATE INDEX idx_login_history_ip ON public.login_history USING btree (ip_address);

CREATE INDEX idx_login_history_status ON public.login_history USING btree (status);

CREATE INDEX idx_login_history_user ON public.login_history USING btree (user_id);

CREATE INDEX idx_lsa_participant ON public.live_session_answers USING btree (participant_id);

CREATE INDEX idx_lsa_session ON public.live_session_answers USING btree (session_id);

CREATE INDEX idx_lsp_session ON public.live_session_participants USING btree (session_id);

CREATE INDEX idx_payroll_period ON public.payroll_entries USING btree (period_year, period_month);

CREATE INDEX idx_payroll_staff ON public.payroll_entries USING btree (staff_user_id);

CREATE INDEX idx_payroll_status ON public.payroll_entries USING btree (status);

CREATE INDEX idx_quiz_attempt_answers_attempt ON public.quiz_attempt_answers USING btree (attempt_id);

CREATE INDEX idx_quiz_attempts_set ON public.quiz_attempts USING btree (quiz_set_id);

CREATE INDEX idx_quiz_attempts_student ON public.quiz_attempts USING btree (student_id);

CREATE INDEX idx_quiz_set_questions_set ON public.quiz_set_questions USING btree (quiz_set_id);

CREATE INDEX idx_quiz_sets_created_by ON public.quiz_sets USING btree (created_by) WHERE (deleted_at IS NULL);

CREATE INDEX idx_quiz_sets_group ON public.quiz_sets USING btree (group_id) WHERE (deleted_at IS NULL);

CREATE INDEX idx_quiz_sets_status ON public.quiz_sets USING btree (status) WHERE (deleted_at IS NULL);

CREATE INDEX idx_quiz_sets_subject ON public.quiz_sets USING btree (subject_id) WHERE (deleted_at IS NULL);

CREATE INDEX idx_role_changes_created ON public.role_changes USING btree (created_at DESC);

CREATE INDEX idx_role_changes_user ON public.role_changes USING btree (changed_user_id);

CREATE INDEX idx_schedule_change_requests_lesson ON public.schedule_change_requests USING btree (schedule_lesson_id);

CREATE INDEX idx_schedule_change_requests_requester ON public.schedule_change_requests USING btree (requested_by);

CREATE INDEX idx_schedule_change_requests_status ON public.schedule_change_requests USING btree (status, created_at DESC);

CREATE INDEX idx_schedule_optimizer_runs_faculty_semester ON public.schedule_optimizer_runs USING btree (faculty_id, semester_id, created_at DESC);

CREATE INDEX idx_schedule_versions_active ON public.schedule_versions USING btree (group_id, semester_id, is_active);

CREATE INDEX idx_schedule_versions_group_semester ON public.schedule_versions USING btree (group_id, semester_id, created_at DESC);

CREATE INDEX idx_schedule_versions_status ON public.schedule_versions USING btree (group_id, semester_id, status);

CREATE INDEX idx_scholarships_status ON public.scholarships USING btree (status);

CREATE INDEX idx_scholarships_student ON public.scholarships USING btree (student_id);

CREATE INDEX idx_scholarships_year ON public.scholarships USING btree (academic_year_id);

CREATE INDEX idx_sec_events_created ON public.security_events USING btree (created_at DESC);

CREATE INDEX idx_sec_events_resolved ON public.security_events USING btree (resolved);

CREATE INDEX idx_sec_events_severity ON public.security_events USING btree (severity);

CREATE INDEX idx_sec_events_type ON public.security_events USING btree (type);

CREATE INDEX idx_teacher_loads_teacher_group ON public.teacher_loads USING btree (teacher_id, group_id);

CREATE INDEX idx_user_roles_role ON public.user_roles USING btree (role);

CREATE INDEX idx_user_roles_user ON public.user_roles USING btree (user_id);

CREATE INDEX idx_user_sessions_active ON public.user_sessions USING btree (is_active);

CREATE INDEX idx_user_sessions_created ON public.user_sessions USING btree (created_at DESC);

CREATE INDEX idx_user_sessions_user ON public.user_sessions USING btree (user_id);

CREATE UNIQUE INDEX ix_academic_years_one_current ON public.academic_years USING btree (is_current) WHERE (is_current = true);

CREATE INDEX ix_ad_delegate ON public.authority_delegations USING btree (delegate_user_id);

CREATE INDEX ix_ad_granted_by ON public.authority_delegations USING btree (granted_by);

CREATE INDEX ix_announcements_campaign ON public.announcements USING btree (campaign_id);

CREATE INDEX ix_announcements_category ON public.announcements USING btree (category);

CREATE INDEX ix_arr_announcement ON public.announcement_reads USING btree (announcement_id);

CREATE INDEX ix_arr_user ON public.announcement_reads USING btree (user_id);

CREATE INDEX ix_att_student ON public.attendance USING btree (student_id);

CREATE INDEX ix_bdl_book ON public.book_download_logs USING btree (book_id);

CREATE INDEX ix_cg_student ON public.current_grades USING btree (student_id);

CREATE INDEX ix_cm_chat ON public.chat_messages USING btree (chat_id, created_at DESC);

CREATE INDEX ix_complaints_category ON public.complaints USING btree (category);

CREATE INDEX ix_complaints_status ON public.complaints USING btree (status);

CREATE INDEX ix_complaints_submitter ON public.complaints USING btree (submitter_id);

CREATE INDEX ix_cr_complaint ON public.complaint_replies USING btree (complaint_id);

CREATE INDEX ix_csh_contract ON public.contract_status_history USING btree (contract_id);

CREATE INDEX ix_da_student ON public.dorm_applications USING btree (student_id);

CREATE INDEX ix_dah_application ON public.dorm_application_history USING btree (application_id);

CREATE INDEX ix_dc_status ON public.discipline_cases USING btree (status);

CREATE INDEX ix_dc_student ON public.discipline_cases USING btree (student_id);

CREATE INDEX ix_ep_exam ON public.exam_proctors USING btree (exam_id);

CREATE INDEX ix_ep_teacher ON public.exam_proctors USING btree (teacher_id);

CREATE INDEX ix_exams_classroom_date ON public.exams USING btree (classroom_id, exam_date) WHERE (classroom_id IS NOT NULL);

CREATE INDEX ix_exams_examiner_date ON public.exams USING btree (examiner_id, exam_date);

CREATE INDEX ix_gr_requested_by ON public.governance_requests USING btree (requested_by);

CREATE INDEX ix_gr_status ON public.governance_requests USING btree (status);

CREATE INDEX ix_hs_student ON public.homework_submissions USING btree (student_id);

CREATE INDEX ix_hw_group ON public.homework_assignments USING btree (group_id);

CREATE INDEX ix_li_date ON public.lesson_instances USING btree (lesson_date);

CREATE INDEX ix_nb_student ON public.nb_records USING btree (student_id);

CREATE INDEX ix_notif_user ON public.notifications USING btree (user_id, status);

CREATE INDEX ix_person_documents_user ON public.person_documents USING btree (user_id);

CREATE INDEX ix_ps_student ON public.parent_students USING btree (student_id);

CREATE INDEX ix_ra_student ON public.risk_alerts USING btree (student_id);

CREATE INDEX ix_rt_semester ON public.ratings USING btree (semester_id);

CREATE INDEX ix_rt_student ON public.ratings USING btree (student_id);

CREATE INDEX ix_sc_student ON public.student_contracts USING btree (student_id);

CREATE UNIQUE INDEX ix_semesters_one_current ON public.semesters USING btree (is_current) WHERE (is_current = true);

CREATE INDEX ix_sir_status ON public.student_intake_requests USING btree (status);

CREATE INDEX ix_sl_group ON public.schedule_lessons USING btree (group_id);

CREATE UNIQUE INDEX ix_sl_no_classroom_conflict ON public.schedule_lessons USING btree (semester_id, classroom_id, weekday, time_slot_id, week_type) WHERE (classroom_id IS NOT NULL);

CREATE UNIQUE INDEX ix_sl_no_group_conflict ON public.schedule_lessons USING btree (semester_id, group_id, weekday, time_slot_id, week_type) WHERE (subgroup IS NULL);

CREATE UNIQUE INDEX ix_sl_no_teacher_conflict ON public.schedule_lessons USING btree (semester_id, teacher_id, weekday, time_slot_id, week_type);

CREATE INDEX ix_sl_teacher ON public.schedule_lessons USING btree (teacher_id);

CREATE INDEX ix_so_student ON public.student_orders USING btree (student_id);

CREATE INDEX ix_st_faculty ON public.strategic_targets USING btree (faculty_id);

CREATE INDEX ix_st_syllabus ON public.syllabus_topics USING btree (syllabus_id);

CREATE INDEX ix_st_year ON public.strategic_targets USING btree (academic_year_id);

CREATE INDEX ix_students_faculty ON public.students USING btree (faculty_id);

CREATE INDEX ix_students_group ON public.students USING btree (group_id);

CREATE INDEX ix_students_social_category ON public.students USING btree (social_category) WHERE (social_category <> 'none'::public.social_category);

CREATE INDEX ix_students_user ON public.students USING btree (user_id);

CREATE INDEX ix_syllabus_ai_runs_syllabus ON public.syllabus_ai_runs USING btree (syllabus_id);

CREATE INDEX ix_ta_test ON public.test_attempts USING btree (test_id);

CREATE INDEX ix_ti_transcript ON public.transcript_items USING btree (transcript_id);

CREATE INDEX ix_tr_student ON public.transcripts USING btree (student_id);

CREATE UNIQUE INDEX scheduling_rules_faculty_unique ON public.scheduling_rules USING btree (faculty_id) WHERE (faculty_id IS NOT NULL);

CREATE UNIQUE INDEX scheduling_rules_global_unique ON public.scheduling_rules USING btree (((faculty_id IS NULL))) WHERE (faculty_id IS NULL);

CREATE UNIQUE INDEX student_documents_intake_doc_type_uq ON public.student_documents USING btree (intake_request_id, doc_type) WHERE (intake_request_id IS NOT NULL);

CREATE UNIQUE INDEX student_documents_student_doc_type_uq ON public.student_documents USING btree (student_id, doc_type) WHERE (student_id IS NOT NULL);

CREATE UNIQUE INDEX uq_hw_sub_assignment_student ON public.homework_submissions USING btree (assignment_id, student_id);

CREATE UNIQUE INDEX ux_dorm_alloc_active_bed ON public.dorm_allocations USING btree (bed_id) WHERE (is_active = true);

CREATE UNIQUE INDEX ux_dorm_alloc_active_student ON public.dorm_allocations USING btree (student_id) WHERE (is_active = true);

CREATE UNIQUE INDEX ux_dormitories_code ON public.dormitories USING btree (code) WHERE (code IS NOT NULL);
