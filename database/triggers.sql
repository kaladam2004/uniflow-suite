-- Extracted from a full local replay of database/migrations (PostgreSQL 17 + pgvector + pg_cron).
-- Reference only: migrations/ is the executable source. Objects from failed migrations are absent — see REPLAY_REPORT.md.

CREATE TRIGGER audit_user_roles AFTER INSERT OR DELETE OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.audit_user_role_change();

CREATE TRIGGER clear_curriculum_semester_on_unlink BEFORE UPDATE ON public.group_schedule_configs FOR EACH ROW EXECUTE FUNCTION public.clear_curriculum_semester_on_unlink();

CREATE TRIGGER exam_result_recompute AFTER INSERT OR DELETE OR UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.trg_exam_result_recompute();

CREATE TRIGGER guard_schedule_version_status BEFORE UPDATE ON public.schedule_versions FOR EACH ROW EXECUTE FUNCTION public.guard_schedule_version_status_transition();

CREATE TRIGGER rating_recompute AFTER INSERT OR DELETE OR UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.trg_rating_recompute();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.academic_years FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.classrooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.current_grades FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.curriculum_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.curriculum_subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.faculties FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.final_results FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.lesson_instances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.schedule_lessons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.semesters FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.teacher_loads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER touch_schedule_change_requests_updated_at BEFORE UPDATE ON public.schedule_change_requests FOR EACH ROW EXECUTE FUNCTION public.touch_schedule_change_requests_updated_at();

CREATE TRIGGER trg_ann_updated BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_att_updated BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_audit_user_roles AFTER INSERT OR DELETE OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.audit_user_role_change();

CREATE TRIGGER trg_ay_updated BEFORE UPDATE ON public.academic_years FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_bk_updated BEFORE UPDATE ON public.books FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_cg_updated BEFORE UPDATE ON public.current_grades FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_classrooms_updated BEFORE UPDATE ON public.classrooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_cm_updated BEFORE UPDATE ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_complaints_due_date BEFORE INSERT ON public.complaints FOR EACH ROW EXECUTE FUNCTION public.set_complaint_due_date();

CREATE TRIGGER trg_complaints_uat BEFORE UPDATE ON public.complaints FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_contract_notify AFTER UPDATE ON public.student_contracts FOR EACH ROW EXECUTE FUNCTION public.trg_notify_contract_change();

CREATE TRIGGER trg_contract_status AFTER UPDATE ON public.student_contracts FOR EACH ROW EXECUTE FUNCTION public.trg_contract_status_history();

CREATE TRIGGER trg_cp_updated BEFORE UPDATE ON public.curriculum_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_cs_updated BEFORE UPDATE ON public.curriculum_subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_da_updated BEFORE UPDATE ON public.dorm_applications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dc_uat BEFORE UPDATE ON public.discipline_cases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_departments_updated BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_alloc_uat BEFORE UPDATE ON public.dorm_allocations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_app_history AFTER INSERT OR UPDATE ON public.dorm_applications FOR EACH ROW EXECUTE FUNCTION public.trg_dorm_application_history();

CREATE TRIGGER trg_dorm_beds_uat BEFORE UPDATE ON public.dorm_beds FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_geo_res_updated BEFORE UPDATE ON public.dorm_geo_resolutions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_payment_logs_uat BEFORE UPDATE ON public.dorm_payment_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_policies_updated BEFORE UPDATE ON public.dorm_priority_policies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dorm_rooms_sync_counts AFTER INSERT OR DELETE OR UPDATE ON public.dorm_rooms FOR EACH ROW EXECUTE FUNCTION public.trg_sync_dormitory_room_counts();

CREATE TRIGGER trg_dorm_updated BEFORE UPDATE ON public.dormitories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_ep_conflict_check BEFORE INSERT OR UPDATE OF teacher_id, exam_id ON public.exam_proctors FOR EACH ROW EXECUTE FUNCTION public.check_proctor_conflicts();

CREATE TRIGGER trg_ep_updated BEFORE UPDATE ON public.exam_proctors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_eprot_updated BEFORE UPDATE ON public.exam_protocols FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_er_lock_immutable BEFORE UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.guard_locked_exam_result_immutable();

CREATE TRIGGER trg_er_lock_no_delete BEFORE DELETE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.guard_locked_exam_result_no_delete();

CREATE TRIGGER trg_er_updated BEFORE UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_ex_updated BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_exam_result_after AFTER INSERT OR DELETE OR UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.trg_exam_result_recompute();

CREATE TRIGGER trg_exam_retake AFTER INSERT OR UPDATE ON public.exam_results FOR EACH ROW EXECUTE FUNCTION public.handle_exam_result();

CREATE TRIGGER trg_exams_conflict_check BEFORE INSERT OR UPDATE OF classroom_id, examiner_id, exam_date, duration_minutes, status ON public.exams FOR EACH ROW EXECUTE FUNCTION public.check_exam_conflicts();

CREATE TRIGGER trg_faculties_updated BEFORE UPDATE ON public.faculties FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_fr_updated BEFORE UPDATE ON public.final_results FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_gr_updated BEFORE UPDATE ON public.governance_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_groups_updated BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_hs_updated BEFORE UPDATE ON public.homework_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_hw_updated BEFORE UPDATE ON public.homework_assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_li_updated BEFORE UPDATE ON public.lesson_instances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_nb_updated BEFORE UPDATE ON public.nb_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_order_execute AFTER UPDATE ON public.student_orders FOR EACH ROW EXECUTE FUNCTION public.trg_order_execute_student_status();

CREATE TRIGGER trg_pp_updated BEFORE UPDATE ON public.parent_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_protect_final_grades BEFORE UPDATE OF final_score ON public.final_results FOR EACH ROW EXECUTE FUNCTION public.protect_finalized_grades();

CREATE TRIGGER trg_quiz_attempt_answers_updated BEFORE UPDATE ON public.quiz_attempt_answers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_quiz_attempts_updated BEFORE UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_quiz_set_questions_updated BEFORE UPDATE ON public.quiz_set_questions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_quiz_sets_updated BEFORE UPDATE ON public.quiz_sets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_rating_after AFTER INSERT OR DELETE OR UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.trg_rating_recompute();

CREATE TRIGGER trg_rp_updated BEFORE UPDATE ON public.rating_periods FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_rs_updated BEFORE UPDATE ON public.risk_scores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_rt_lock_immutable BEFORE UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.guard_locked_rating_immutable();

CREATE TRIGGER trg_rt_lock_no_delete BEFORE DELETE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.guard_locked_rating_no_delete();

CREATE TRIGGER trg_rt_updated BEFORE UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_sc_updated BEFORE UPDATE ON public.student_contracts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_sem_updated BEFORE UPDATE ON public.semesters FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_sfi_updated BEFORE UPDATE ON public.student_family_info FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_sl_updated BEFORE UPDATE ON public.schedule_lessons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_so_updated BEFORE UPDATE ON public.student_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_ss_updated BEFORE UPDATE ON public.system_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_st_updated BEFORE UPDATE ON public.strategic_targets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_st_updated BEFORE UPDATE ON public.syllabus_topics FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_student_order_execution AFTER UPDATE OF status ON public.student_orders FOR EACH ROW EXECUTE FUNCTION public.handle_student_order_execution();

CREATE TRIGGER trg_students_updated BEFORE UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_subjects_updated BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_syll_updated BEFORE UPDATE ON public.syllabi FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_sync_hw_submission_ids BEFORE INSERT OR UPDATE ON public.homework_submissions FOR EACH ROW EXECUTE FUNCTION public.sync_homework_submission_ids();

CREATE TRIGGER trg_sync_ledger AFTER INSERT OR DELETE OR UPDATE ON public.ledger_entries FOR EACH ROW EXECUTE FUNCTION public.sync_ledger_to_contract();

CREATE TRIGGER trg_tbs_updated BEFORE UPDATE ON public.teacher_book_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_test_updated BEFORE UPDATE ON public.tests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tests_updated BEFORE UPDATE ON public.tests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tl_updated BEFORE UPDATE ON public.teacher_loads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tp_updated BEFORE UPDATE ON public.teacher_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tr_updated BEFORE UPDATE ON public.transcripts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_check_approval_history AFTER UPDATE ON public.check_submissions FOR EACH ROW EXECUTE FUNCTION public.log_check_approval_history();

CREATE TRIGGER trigger_check_approval_ledger_entry AFTER UPDATE ON public.check_submissions FOR EACH ROW WHEN ((((new.status)::text = 'approved'::text) AND ((old.status)::text <> 'approved'::text))) EXECUTE FUNCTION public.create_ledger_entry_on_check_approval();

CREATE TRIGGER trigger_contract_status_on_check_approval AFTER UPDATE ON public.check_submissions FOR EACH ROW WHEN ((((new.status)::text = 'approved'::text) AND ((old.status)::text <> 'approved'::text))) EXECUTE FUNCTION public.update_contract_status_on_check_approval();

CREATE TRIGGER update_calendar_events_updated_at BEFORE UPDATE ON public.calendar_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_group_schedule_configs_updated_at BEFORE UPDATE ON public.group_schedule_configs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_schedule_versions_updated_at BEFORE UPDATE ON public.schedule_versions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_scheduling_rules_updated_at BEFORE UPDATE ON public.scheduling_rules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
