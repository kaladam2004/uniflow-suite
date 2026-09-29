# Inventory

- Live snapshot: 132 tables, 52 enums, 63 functions, 190 FK relationships
- Local replay: 111 triggers, 395 policy/RLS statements, 152 indexes, 266 FK statements
- Functions with a source definition in migrations: 102

## Functions / RPC (ordered by the migration that last defines them)

| # | Function | Last defined in | Security | auth.uid() | In live snapshot | Status |
|---|---|---|---|---|---|---|
| 001 | `audit_user_role_change` | 001 | SECURITY DEFINER | yes | no | OK |
| 002 | `current_user_is_super_admin` | 001 | SECURITY DEFINER | yes | yes | OK |
| 003 | `handle_new_user` | 001 | SECURITY DEFINER | no | no | OK |
| 004 | `has_any_role` | 001 | SECURITY DEFINER | no | yes | OK |
| 005 | `has_role` | 001 | SECURITY DEFINER | no | yes | OK |
| 006 | `update_updated_at_column` | 001 | INVOKER | no | no | OK |
| 007 | `trg_exam_result_recompute` | 002 | SECURITY DEFINER | no | no | OK |
| 008 | `trg_rating_recompute` | 002 | SECURITY DEFINER | no | no | OK |
| 009 | `compute_letter_grade` | 003 | INVOKER | no | yes | OK |
| 010 | `compute_numeric_grade` | 005 | INVOKER | no | yes | OK |
| 011 | `compute_verbal_label` | 005 | INVOKER | no | yes | OK |
| 012 | `trg_contract_status_history` | 005 | SECURITY DEFINER | yes | no | OK |
| 013 | `student_exam_eligible` | 006 | SECURITY DEFINER | no | no | OK |
| 014 | `trg_notify_contract_change` | 006 | SECURITY DEFINER | no | no | OK |
| 015 | `trg_order_execute_student_status` | 006 | SECURITY DEFINER | no | no | OK |
| 016 | `handle_student_order_execution` | 008 | SECURITY DEFINER | no | no | OK |
| 017 | `protect_finalized_grades` | 008 | SECURITY DEFINER | no | no | OK |
| 018 | `score_to_point` | 008 | INVOKER | no | no | OK |
| 019 | `sync_student_gpa` | 008 | SECURITY DEFINER | no | no | OK |
| 020 | `calculate_student_risk` | 010 | SECURITY DEFINER | no | yes | OK |
| 021 | `sync_ledger_to_contract` | 010 | SECURITY DEFINER | no | no | OK |
| 022 | `sync_homework_submission_ids` | 014 | INVOKER | no | no | OK |
| 023 | `create_chat_session` | 016 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 016 FAILS ON REPLAY |
| 024 | `detect_message_language` | 016 | INVOKER | no | yes | SOURCE MIGRATION 016 FAILS ON REPLAY |
| 025 | `log_chat_message` | 016 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 016 FAILS ON REPLAY |
| 026 | `update_chat_session_timestamp` | 016 | INVOKER | no | no | SOURCE MIGRATION 016 FAILS ON REPLAY |
| 027 | `update_message_count` | 016 | INVOKER | no | no | SOURCE MIGRATION 016 FAILS ON REPLAY |
| 028 | `set_schedule_version_active` | 018 | SECURITY DEFINER | no | no | OK |
| 029 | `create_ledger_entry_on_check_approval` | 019 | SECURITY DEFINER | no | no | OK |
| 030 | `log_check_approval_history` | 019 | SECURITY DEFINER | no | no | OK |
| 031 | `update_contract_status_on_check_approval` | 019 | SECURITY DEFINER | no | no | OK |
| 032 | `_seed_ensure_teacher` | 020 | SECURITY DEFINER | no | no | OK |
| 033 | `recompute_final_result` | 027 | SECURITY DEFINER | yes | yes | OK |
| 034 | `curator_group_ids` | 035 | SECURITY DEFINER | no | yes | OK |
| 035 | `current_user_is_dean_of_faculty` | 037 | SECURITY DEFINER | yes | yes | OK |
| 036 | `current_user_can_manage_curator_group` | 038 | SECURITY DEFINER | yes | yes | OK |
| 037 | `user_can_view_group_schedule` | 040 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 040 FAILS ON REPLAY |
| 038 | `current_user_can_view_schedule_teacher` | 041 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 041 FAILS ON REPLAY |
| 039 | `dorm_record_payment` | 043 | SECURITY DEFINER | yes | yes | OK |
| 040 | `trg_sync_dormitory_room_counts` | 044 | SECURITY DEFINER | no | no | OK |
| 041 | `current_user_dept_ids` | 051 | SECURITY DEFINER | yes | yes | OK |
| 042 | `current_user_faculty_ids` | 051 | SECURITY DEFINER | yes | yes | OK |
| 043 | `current_user_has_global_view` | 051 | SECURITY DEFINER | yes | yes | OK |
| 044 | `current_user_can_view_curator_student` | 052 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 052 FAILS ON REPLAY |
| 045 | `get_system_health_stats` | 062 | SECURITY DEFINER | no | no | OK |
| 046 | `log_dorm_application_status_change` | 077 | SECURITY DEFINER | no | no | OK |
| 047 | `set_complaint_due_date` | 079 | INVOKER | no | no | OK |
| 048 | `generate_security_demo_data` | 082 | SECURITY DEFINER | no | no | OK |
| 049 | `group_curator_user_id` | 086 | SECURITY DEFINER | no | yes | OK |
| 050 | `check_exam_conflicts` | 096 | INVOKER | no | no | OK |
| 051 | `check_proctor_conflicts` | 096 | INVOKER | no | no | OK |
| 052 | `handle_exam_result` | 096 | SECURITY DEFINER | no | no | OK |
| 053 | `data_import_commit` | 097 | SECURITY DEFINER | yes | yes | OK |
| 054 | `data_import_rollback` | 097 | SECURITY DEFINER | yes | yes | OK |
| 055 | `publish_scheduled_announcements` | 098 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 098 FAILS ON REPLAY |
| 056 | `reject_schedule_version` | 101 | SECURITY DEFINER | yes | yes | SOURCE MIGRATION 101 FAILS ON REPLAY |
| 057 | `submit_schedule_version_for_approval` | 101 | SECURITY DEFINER | yes | yes | SOURCE MIGRATION 101 FAILS ON REPLAY |
| 058 | `approve_schedule_version` | 102 | SECURITY DEFINER | yes | yes | OK |
| 059 | `clear_curriculum_semester_on_unlink` | 102 | INVOKER | no | no | OK |
| 060 | `create_schedule_version_draft` | 102 | SECURITY DEFINER | yes | yes | OK |
| 061 | `guard_schedule_version_status_transition` | 102 | INVOKER | no | no | OK |
| 062 | `review_schedule_change_request` | 104 | SECURITY DEFINER | yes | yes | OK |
| 063 | `touch_schedule_change_requests_updated_at` | 104 | INVOKER | no | no | OK |
| 064 | `publish_schedule_version` | 107 | SECURITY DEFINER | yes | yes | OK |
| 065 | `dorm_cancel_application` | 109 | SECURITY DEFINER | yes | yes | OK |
| 066 | `dorm_check_in` | 109 | SECURITY DEFINER | yes | yes | OK |
| 067 | `dorm_evict_resident` | 109 | SECURITY DEFINER | yes | yes | OK |
| 068 | `dorm_notify_student` | 109 | SECURITY DEFINER | no | yes | OK |
| 069 | `dorm_review_application` | 109 | SECURITY DEFINER | yes | yes | OK |
| 070 | `dorm_submit_application` | 109 | SECURITY DEFINER | yes | yes | OK |
| 071 | `dorm_transfer_resident` | 109 | SECURITY DEFINER | yes | yes | OK |
| 072 | `trg_dorm_application_history` | 109 | SECURITY DEFINER | yes | no | OK |
| 073 | `is_dorm_staff` | 111 | SECURITY DEFINER | no | yes | OK |
| 074 | `user_can_view_student` | 113 | SECURITY DEFINER | yes | yes | SOURCE MIGRATION 113 FAILS ON REPLAY |
| 075 | `can_view_profile_fast` | 114 | SECURITY DEFINER | yes | yes | SOURCE MIGRATION 114 FAILS ON REPLAY |
| 076 | `current_user_can_view_curator_group` | 114 | SECURITY DEFINER | yes | yes | SOURCE MIGRATION 114 FAILS ON REPLAY |
| 077 | `dorm_allocate_from_waitlist` | 115 | SECURITY DEFINER | yes | yes | OK |
| 078 | `save_schedule_transaction` | 116 | SECURITY DEFINER | yes | yes | OK |
| 079 | `set_applicant_status` | 118 | SECURITY DEFINER | yes | yes | OK |
| 080 | `guard_locked_exam_result_immutable` | 134 | INVOKER | no | no | OK |
| 081 | `guard_locked_exam_result_no_delete` | 134 | INVOKER | no | no | OK |
| 082 | `guard_locked_rating_immutable` | 134 | INVOKER | no | no | OK |
| 083 | `guard_locked_rating_no_delete` | 134 | INVOKER | no | no | OK |
| 084 | `dorm_activate_priority_policy` | 143 | SECURITY DEFINER | yes | yes | OK |
| 085 | `dorm_record_review_decision` | 143 | SECURITY DEFINER | yes | yes | OK |
| 086 | `dorm_save_priority_policy` | 143 | SECURITY DEFINER | yes | yes | OK |
| 087 | `auto_archive_on_student_status_change` | 144 | SECURITY DEFINER | yes | no | SOURCE MIGRATION 144 FAILS ON REPLAY |
| 088 | `match_book_chunks` | 150 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 150 FAILS ON REPLAY |
| 089 | `search_book_chunks_text` | 150 | SECURITY DEFINER | no | yes | SOURCE MIGRATION 150 FAILS ON REPLAY |
| 090 | `move_schedule_lesson` | 152 | SECURITY DEFINER | yes | yes | OK |
| 091 | `advance_live_session` | 154 | SECURITY DEFINER | yes | yes | OK |
| 092 | `finish_live_session` | 154 | SECURITY DEFINER | yes | yes | OK |
| 093 | `get_live_question_public` | 154 | SECURITY DEFINER | yes | yes | OK |
| 094 | `increment_live_participant_score` | 154 | SECURITY DEFINER | no | yes | OK |
| 095 | `join_live_session` | 154 | SECURITY DEFINER | yes | yes | OK |
| 096 | `start_live_session` | 154 | SECURITY DEFINER | yes | yes | OK |
| 097 | `is_live_session_participant` | 155 | SECURITY DEFINER | no | yes | OK |
| 098 | `is_live_session_teacher` | 155 | SECURITY DEFINER | no | yes | OK |
| 099 | `_calculate_student_risk_ml_core` | 156 | SECURITY DEFINER | no | yes | OK |
| 100 | `calculate_student_risk_ml` | 156 | SECURITY DEFINER | yes | yes | OK |
| 101 | `get_group_roster` | 158 | SECURITY DEFINER | yes | yes | OK |
| 102 | `get_teacher_directory` | 159 | SECURITY DEFINER | no | yes | OK |

## NOT FOUND — in live snapshot but no definition anywhere in the repository

- none

## Enums (live snapshot)

- `academic_degree`: none, bachelor, specialist, master, phd, professor
- `announcement_audience`: all, faculty, group, role, students, teachers, parents, staff
- `app_role`: super_admin, rector, academic_council, dean, vice_dean, head_of_department, teacher, curator, student, parent, registrar, librarian, dormitory_manager, exam_manager, test_center_admin
- `assignment_status`: draft, confirmed, archived
- `attendance_status`: present, absent, late, excused
- `bed_status`: free, occupied, reserved, maintenance
- `book_submission_status`: pending, approved, rejected
- `chat_language`: en, ru, tg, fa, uz
- `chat_message_role`: user, assistant, system
- `chat_session_status`: active, archived, closed
- `classroom_type`: lecture, seminar, laboratory, computer, sport, other
- `contract_status`: not_submitted, submitted, verified, rejected, pending, paid
- `curriculum_status`: draft, approved, archived
- `document_verification_status`: pending, verified, rejected
- `dorm_app_status`: submitted, under_review, approved, rejected, waitlisted, allocated
- `education_level`: bachelor, specialist, master, phd
- `exam_session`: regular, retake1, retake2, commission
- `exam_status`: draft, scheduled, active, completed, retake, archived
- `exam_type`: exam, differentiated_credit, credit, coursework
- `funding_type`: budget, contract, grant
- `grade_kind`: oral, written, homework, control, lab, srs
- `homework_status`: draft, published, closed
- `live_session_status`: waiting, question, results, finished
- `notification_status`: unread, read, archived
- `order_status`: draft, issued, archived, executed
- `order_type`: enroll, expel, academic_leave, reinstate, transfer, graduate, other
- `person_life_status`: alive, deceased, unknown
- `prior_institution_type`: school, lyceum, college, university
- `question_type`: multiple_choice, true_false, text, drag_drop
- `quiz_attempt_status`: in_progress, submitted, graded, expired
- `quiz_difficulty`: easy, medium, hard, mixed
- `quiz_language`: tg, ru, en
- `quiz_question_type`: mcq, short_answer, drag_drop, true_false
- `quiz_set_status`: draft, generating, ready, published, archived, failed
- `rating_kind`: R1, R2
- `rating_period_status`: draft, active, closed, archived
- `risk_level`: low, medium, high, critical
- `schedule_version_status`: draft, pending_approval, approved, published, rejected
- `semester_type`: autumn, spring, summer
- `social_category`: none, half_orphan, orphan, disabled
- `student_document_type`: passport, certificate, photo, residence_certificate, graduation_certificate, health_form38
- `student_intake_status`: pending, submitted, confirmed, cancelled
- `student_status`: applicant, active, academic_leave, expelled, graduated, transferred
- `study_form`: full_time, part_time, evening, distance
- `study_shift`: shift1, shift2
- `submission_status`: submitted, late, graded, rejected, not_submitted
- `syllabus_status`: draft, submitted, approved, rejected, archived
- `test_status`: draft, scheduled, active, completed, cancelled
- `transcript_status`: draft, issued, archived, submitted, approved
- `user_status`: active, blocked, archived, pending
- `week_type`: weekly, odd, even
- `weekday`: mon, tue, wed, thu, fri, sat

## Tables (live snapshot)

`academic_years`, `active_devices`, `ai_config`, `ai_logs`, `ai_moderation_flags`, `ai_prompt_versions`, `ai_response_cache`, `ai_role_access`, `announcement_reads`, `announcements`, `api_logs`, `applicants`, `archive_records`, `assets`, `attendance`, `audit_logs`, `authority_delegations`, `book_categories`, `book_chapters`, `book_chunks`, `book_download_logs`, `book_ingestion_jobs`, `books`, `calendar_events`, `chat_analytics`, `chat_knowledge_base`, `chat_messages`, `chat_sessions`, `check_approval_history`, `check_submissions`, `classrooms`, `complaint_replies`, `complaints`, `contract_status_history`, `current_grades`, `curriculum_plans`, `curriculum_subjects`, `data_export_jobs`, `data_export_schedules`, `data_import_dataset_meta`, `data_import_jobs`, `departments`, `discipline_cases`, `dorm_allocations`, `dorm_application_history`, `dorm_application_scores`, `dorm_applications`, `dorm_beds`, `dorm_geo_points`, `dorm_geo_resolutions`, `dorm_payment_logs`, `dorm_priority_policies`, `dorm_review_decisions`, `dorm_rooms`, `dormitories`, `exam_proctors`, `exam_protocols`, `exam_results`, `exams`, `faculties`, `final_results`, `governance_requests`, `group_schedule_configs`, `groups`, `homework_assignments`, `homework_submissions`, `language_settings`, `ledger_entries`, `lesson_instances`, `library_sources`, `live_session_answers`, `live_session_participants`, `live_sessions`, `login_history`, `nb_records`, `notifications`, `parent_profiles`, `parent_students`, `payroll_entries`, `person_documents`, `profiles`, `quiz_attempt_answers`, `quiz_attempts`, `quiz_set_questions`, `quiz_sets`, `rating_periods`, `ratings`, `risk_alerts`, `risk_scores`, `role_changes`, `role_permissions`, `schedule_change_requests`, `schedule_lessons`, `schedule_optimizer_runs`, `schedule_versions`, `scheduling_rules`, `scholarships`, `security_events`, `semesters`, `strategic_targets`, `student_contracts`, `student_documents`, `student_family_info`, `student_intake_requests`, `student_orders`, `students`, `subjects`, `syllabi`, `syllabus_ai_runs`, `syllabus_topics`, `system_settings`, `teacher_availability`, `teacher_awards`, `teacher_book_submissions`, `teacher_educations`, `teacher_experiences`, `teacher_languages`, `teacher_links`, `teacher_loads`, `teacher_profiles`, `teacher_projects`, `teacher_publications`, `teacher_skills`, `test_attempts`, `test_options`, `test_questions`, `tests`, `time_slots`, `transcript_items`, `transcripts`, `user_roles`, `user_sessions`
