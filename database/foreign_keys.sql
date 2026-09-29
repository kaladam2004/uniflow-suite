-- Extracted from a full local replay of database/migrations (PostgreSQL 17 + pgvector + pg_cron).
-- Reference only: migrations/ is the executable source. Objects from failed migrations are absent — see REPLAY_REPORT.md.

ALTER TABLE ONLY public.active_devices
    ADD CONSTRAINT active_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ai_logs
    ADD CONSTRAINT ai_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ai_moderation_flags
    ADD CONSTRAINT ai_moderation_flags_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ai_prompt_versions
    ADD CONSTRAINT ai_prompt_versions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES public.announcements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.announcement_reads
    ADD CONSTRAINT announcement_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.api_logs
    ADD CONSTRAINT api_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicants
    ADD CONSTRAINT applicants_assigned_department_id_fkey FOREIGN KEY (assigned_department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicants
    ADD CONSTRAINT applicants_assigned_group_id_fkey FOREIGN KEY (assigned_group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicants
    ADD CONSTRAINT applicants_converted_student_id_fkey FOREIGN KEY (converted_student_id) REFERENCES public.students(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicants
    ADD CONSTRAINT applicants_desired_faculty_id_fkey FOREIGN KEY (desired_faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.applicants
    ADD CONSTRAINT applicants_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.archive_records
    ADD CONSTRAINT archive_records_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.archive_records
    ADD CONSTRAINT archive_records_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.student_orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.archive_records
    ADD CONSTRAINT archive_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT assets_classroom_id_fkey FOREIGN KEY (classroom_id) REFERENCES public.classrooms(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT assets_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT assets_responsible_user_id_fkey FOREIGN KEY (responsible_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_lesson_instance_id_fkey FOREIGN KEY (lesson_instance_id) REFERENCES public.lesson_instances(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.authority_delegations
    ADD CONSTRAINT authority_delegations_delegate_user_id_fkey FOREIGN KEY (delegate_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.authority_delegations
    ADD CONSTRAINT authority_delegations_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.authority_delegations
    ADD CONSTRAINT authority_delegations_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.authority_delegations
    ADD CONSTRAINT authority_delegations_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.book_categories
    ADD CONSTRAINT book_categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.book_categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.book_download_logs
    ADD CONSTRAINT book_download_logs_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.book_download_logs
    ADD CONSTRAINT book_download_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.book_categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.calendar_events
    ADD CONSTRAINT calendar_events_classroom_id_fkey FOREIGN KEY (classroom_id) REFERENCES public.classrooms(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.calendar_events
    ADD CONSTRAINT calendar_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.calendar_events
    ADD CONSTRAINT calendar_events_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.calendar_events
    ADD CONSTRAINT calendar_events_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.chat_members
    ADD CONSTRAINT chat_members_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES public.chats(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_members
    ADD CONSTRAINT chat_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES public.chats(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chats
    ADD CONSTRAINT chats_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.chats
    ADD CONSTRAINT chats_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.chats
    ADD CONSTRAINT chats_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.check_approval_history
    ADD CONSTRAINT check_approval_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.check_approval_history
    ADD CONSTRAINT check_approval_history_check_submission_id_fkey FOREIGN KEY (check_submission_id) REFERENCES public.check_submissions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.check_submissions
    ADD CONSTRAINT check_submissions_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.student_contracts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.check_submissions
    ADD CONSTRAINT check_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.check_submissions
    ADD CONSTRAINT check_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.check_submissions
    ADD CONSTRAINT check_submissions_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.classrooms
    ADD CONSTRAINT classrooms_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.complaint_replies
    ADD CONSTRAINT complaint_replies_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.complaint_replies
    ADD CONSTRAINT complaint_replies_complaint_id_fkey FOREIGN KEY (complaint_id) REFERENCES public.complaints(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_submitter_id_fkey FOREIGN KEY (submitter_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contract_status_history
    ADD CONSTRAINT contract_status_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.contract_status_history
    ADD CONSTRAINT contract_status_history_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.student_contracts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.current_grades
    ADD CONSTRAINT current_grades_lesson_instance_id_fkey FOREIGN KEY (lesson_instance_id) REFERENCES public.lesson_instances(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.current_grades
    ADD CONSTRAINT current_grades_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.curriculum_plans
    ADD CONSTRAINT curriculum_plans_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT curriculum_subjects_curriculum_plan_id_fkey FOREIGN KEY (curriculum_plan_id) REFERENCES public.curriculum_plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT curriculum_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.data_export_jobs
    ADD CONSTRAINT data_export_jobs_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.data_export_schedules
    ADD CONSTRAINT data_export_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.data_import_jobs
    ADD CONSTRAINT data_import_jobs_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.discipline_cases
    ADD CONSTRAINT discipline_cases_linked_order_id_fkey FOREIGN KEY (linked_order_id) REFERENCES public.student_orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.discipline_cases
    ADD CONSTRAINT discipline_cases_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.discipline_cases
    ADD CONSTRAINT discipline_cases_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_allocations
    ADD CONSTRAINT dorm_allocations_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.dorm_applications(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_allocations
    ADD CONSTRAINT dorm_allocations_bed_id_fkey FOREIGN KEY (bed_id) REFERENCES public.dorm_beds(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.dorm_allocations
    ADD CONSTRAINT dorm_allocations_previous_bed_id_fkey FOREIGN KEY (previous_bed_id) REFERENCES public.dorm_beds(id);

ALTER TABLE ONLY public.dorm_allocations
    ADD CONSTRAINT dorm_allocations_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_application_history
    ADD CONSTRAINT dorm_application_history_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.dorm_applications(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_application_history
    ADD CONSTRAINT dorm_application_history_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.dorm_application_scores
    ADD CONSTRAINT dorm_application_scores_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.dorm_applications(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_application_scores
    ADD CONSTRAINT dorm_application_scores_policy_id_fkey FOREIGN KEY (policy_id) REFERENCES public.dorm_priority_policies(id);

ALTER TABLE ONLY public.dorm_applications
    ADD CONSTRAINT dorm_applications_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.dorm_applications
    ADD CONSTRAINT dorm_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.dorm_applications
    ADD CONSTRAINT dorm_applications_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_beds
    ADD CONSTRAINT dorm_beds_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.dorm_rooms(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_payment_logs
    ADD CONSTRAINT dorm_payment_logs_allocation_id_fkey FOREIGN KEY (allocation_id) REFERENCES public.dorm_allocations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_payment_logs
    ADD CONSTRAINT dorm_payment_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_priority_policies
    ADD CONSTRAINT dorm_priority_policies_activated_by_fkey FOREIGN KEY (activated_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.dorm_priority_policies
    ADD CONSTRAINT dorm_priority_policies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.dorm_review_decisions
    ADD CONSTRAINT dorm_review_decisions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id);

ALTER TABLE ONLY public.dorm_review_decisions
    ADD CONSTRAINT dorm_review_decisions_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.dorm_applications(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dorm_rooms
    ADD CONSTRAINT dorm_rooms_dormitory_id_fkey FOREIGN KEY (dormitory_id) REFERENCES public.dormitories(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.dormitories
    ADD CONSTRAINT dormitories_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.exam_proctors
    ADD CONSTRAINT exam_proctors_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.exam_proctors
    ADD CONSTRAINT exam_proctors_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exam_proctors
    ADD CONSTRAINT exam_proctors_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exam_protocols
    ADD CONSTRAINT exam_protocols_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exam_protocols
    ADD CONSTRAINT exam_protocols_generated_by_fkey FOREIGN KEY (generated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.exam_protocols
    ADD CONSTRAINT exam_protocols_signed_by_fkey FOREIGN KEY (signed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT exam_results_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT exam_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_classroom_id_fkey FOREIGN KEY (classroom_id) REFERENCES public.classrooms(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.final_results
    ADD CONSTRAINT final_results_recalculated_by_fkey FOREIGN KEY (recalculated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.final_results
    ADD CONSTRAINT final_results_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.final_results
    ADD CONSTRAINT final_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.final_results
    ADD CONSTRAINT final_results_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.governance_requests
    ADD CONSTRAINT governance_requests_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.governance_requests
    ADD CONSTRAINT governance_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.governance_requests
    ADD CONSTRAINT governance_requests_target_department_id_fkey FOREIGN KEY (target_department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.governance_requests
    ADD CONSTRAINT governance_requests_target_faculty_id_fkey FOREIGN KEY (target_faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.governance_requests
    ADD CONSTRAINT governance_requests_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.group_schedule_configs
    ADD CONSTRAINT group_schedule_configs_curriculum_plan_id_fkey FOREIGN KEY (curriculum_plan_id) REFERENCES public.curriculum_plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.group_schedule_configs
    ADD CONSTRAINT group_schedule_configs_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.group_schedule_configs
    ADD CONSTRAINT group_schedule_configs_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_curator_id_fkey FOREIGN KEY (curator_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_lesson_instance_id_fkey FOREIGN KEY (lesson_instance_id) REFERENCES public.lesson_instances(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_homework_id_fkey FOREIGN KEY (homework_id) REFERENCES public.homework_assignments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES public.student_contracts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.lesson_instances
    ADD CONSTRAINT lesson_instances_schedule_lesson_id_fkey FOREIGN KEY (schedule_lesson_id) REFERENCES public.schedule_lessons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_session_answers
    ADD CONSTRAINT live_session_answers_participant_id_fkey FOREIGN KEY (participant_id) REFERENCES public.live_session_participants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_session_answers
    ADD CONSTRAINT live_session_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.quiz_set_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_session_answers
    ADD CONSTRAINT live_session_answers_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.live_sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_session_participants
    ADD CONSTRAINT live_session_participants_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.live_sessions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_session_participants
    ADD CONSTRAINT live_session_participants_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_quiz_set_id_fkey FOREIGN KEY (quiz_set_id) REFERENCES public.quiz_sets(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.login_history
    ADD CONSTRAINT login_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.nb_records
    ADD CONSTRAINT nb_records_nb_declared_by_fkey FOREIGN KEY (nb_declared_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.nb_records
    ADD CONSTRAINT nb_records_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nb_records
    ADD CONSTRAINT nb_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.nb_records
    ADD CONSTRAINT nb_records_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.parent_profiles
    ADD CONSTRAINT parent_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.parent_students
    ADD CONSTRAINT parent_students_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.parent_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.parent_students
    ADD CONSTRAINT parent_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_staff_user_id_fkey FOREIGN KEY (staff_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.person_documents
    ADD CONSTRAINT person_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.person_documents
    ADD CONSTRAINT person_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_attempt_answers
    ADD CONSTRAINT quiz_attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.quiz_attempts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_attempt_answers
    ADD CONSTRAINT quiz_attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.quiz_set_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_quiz_set_id_fkey FOREIGN KEY (quiz_set_id) REFERENCES public.quiz_sets(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_set_questions
    ADD CONSTRAINT quiz_set_questions_quiz_set_id_fkey FOREIGN KEY (quiz_set_id) REFERENCES public.quiz_sets(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_sets
    ADD CONSTRAINT quiz_sets_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quiz_sets
    ADD CONSTRAINT quiz_sets_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quiz_sets
    ADD CONSTRAINT quiz_sets_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quiz_sets
    ADD CONSTRAINT quiz_sets_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rating_periods
    ADD CONSTRAINT rating_periods_activated_by_fkey FOREIGN KEY (activated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rating_periods
    ADD CONSTRAINT rating_periods_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rating_periods
    ADD CONSTRAINT rating_periods_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_rating_period_id_fkey FOREIGN KEY (rating_period_id) REFERENCES public.rating_periods(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ratings
    ADD CONSTRAINT ratings_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.risk_alerts
    ADD CONSTRAINT risk_alerts_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.risk_alerts
    ADD CONSTRAINT risk_alerts_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.risk_alerts
    ADD CONSTRAINT risk_alerts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.risk_scores
    ADD CONSTRAINT risk_scores_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.risk_scores
    ADD CONSTRAINT risk_scores_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.role_changes
    ADD CONSTRAINT role_changes_changed_user_id_fkey FOREIGN KEY (changed_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.role_changes
    ADD CONSTRAINT role_changes_performed_by_id_fkey FOREIGN KEY (performed_by_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_requested_classroom_id_fkey FOREIGN KEY (requested_classroom_id) REFERENCES public.classrooms(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_requested_time_slot_id_fkey FOREIGN KEY (requested_time_slot_id) REFERENCES public.time_slots(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_change_requests
    ADD CONSTRAINT schedule_change_requests_schedule_lesson_id_fkey FOREIGN KEY (schedule_lesson_id) REFERENCES public.schedule_lessons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_classroom_id_fkey FOREIGN KEY (classroom_id) REFERENCES public.classrooms(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.profiles(user_id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.schedule_lessons
    ADD CONSTRAINT schedule_lessons_time_slot_id_fkey FOREIGN KEY (time_slot_id) REFERENCES public.time_slots(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_schedule_version_id_fkey FOREIGN KEY (schedule_version_id) REFERENCES public.schedule_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_optimizer_runs
    ADD CONSTRAINT schedule_optimizer_runs_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_versions
    ADD CONSTRAINT schedule_versions_config_id_fkey FOREIGN KEY (config_id) REFERENCES public.group_schedule_configs(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.schedule_versions
    ADD CONSTRAINT schedule_versions_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.schedule_versions
    ADD CONSTRAINT schedule_versions_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.scheduling_rules
    ADD CONSTRAINT scheduling_rules_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.scholarships
    ADD CONSTRAINT scholarships_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.scholarships
    ADD CONSTRAINT scholarships_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.scholarships
    ADD CONSTRAINT scholarships_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.strategic_targets
    ADD CONSTRAINT strategic_targets_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.strategic_targets
    ADD CONSTRAINT strategic_targets_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.strategic_targets
    ADD CONSTRAINT strategic_targets_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.student_contracts
    ADD CONSTRAINT student_contracts_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.student_contracts
    ADD CONSTRAINT student_contracts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.student_documents
    ADD CONSTRAINT student_documents_intake_request_id_fkey FOREIGN KEY (intake_request_id) REFERENCES public.student_intake_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.student_documents
    ADD CONSTRAINT student_documents_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.student_documents
    ADD CONSTRAINT student_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.student_documents
    ADD CONSTRAINT student_documents_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.student_family_info
    ADD CONSTRAINT student_family_info_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_confirmed_student_id_fkey FOREIGN KEY (confirmed_student_id) REFERENCES public.students(id);

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id);

ALTER TABLE ONLY public.student_intake_requests
    ADD CONSTRAINT student_intake_requests_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id);

ALTER TABLE ONLY public.student_orders
    ADD CONSTRAINT student_orders_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.student_orders
    ADD CONSTRAINT student_orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.student_orders
    ADD CONSTRAINT student_orders_executed_by_fkey FOREIGN KEY (executed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.student_orders
    ADD CONSTRAINT student_orders_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_profile_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_file_uploaded_by_fkey FOREIGN KEY (file_uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.profiles(user_id) ON DELETE SET NULL;

ALTER TABLE ONLY public.syllabi
    ADD CONSTRAINT syllabi_teacher_load_id_fkey FOREIGN KEY (teacher_load_id) REFERENCES public.teacher_loads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.syllabus_ai_runs
    ADD CONSTRAINT syllabus_ai_runs_syllabus_id_fkey FOREIGN KEY (syllabus_id) REFERENCES public.syllabi(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.syllabus_topics
    ADD CONSTRAINT syllabus_topics_syllabus_id_fkey FOREIGN KEY (syllabus_id) REFERENCES public.syllabi(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teacher_awards
    ADD CONSTRAINT teacher_awards_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_book_submissions
    ADD CONSTRAINT teacher_book_submissions_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teacher_book_submissions
    ADD CONSTRAINT teacher_book_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teacher_book_submissions
    ADD CONSTRAINT teacher_book_submissions_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_educations
    ADD CONSTRAINT teacher_educations_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_experiences
    ADD CONSTRAINT teacher_experiences_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_languages
    ADD CONSTRAINT teacher_languages_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_links
    ADD CONSTRAINT teacher_links_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_loads
    ADD CONSTRAINT teacher_loads_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_loads
    ADD CONSTRAINT teacher_loads_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_loads
    ADD CONSTRAINT teacher_loads_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_projects
    ADD CONSTRAINT teacher_projects_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_publications
    ADD CONSTRAINT teacher_publications_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teacher_skills
    ADD CONSTRAINT teacher_skills_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.test_options
    ADD CONSTRAINT test_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.test_questions(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT test_questions_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transcript_items
    ADD CONSTRAINT transcript_items_final_result_id_fkey FOREIGN KEY (final_result_id) REFERENCES public.final_results(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.transcript_items
    ADD CONSTRAINT transcript_items_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.transcript_items
    ADD CONSTRAINT transcript_items_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.transcript_items
    ADD CONSTRAINT transcript_items_transcript_id_fkey FOREIGN KEY (transcript_id) REFERENCES public.transcripts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transcripts
    ADD CONSTRAINT transcripts_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.transcripts
    ADD CONSTRAINT transcripts_issued_by_fkey FOREIGN KEY (issued_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.transcripts
    ADD CONSTRAINT transcripts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES auth.users(id);

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
