# Replay report — migrations 001 → 159 on an empty database

- Migrations: **159**, passed: **122**, failed: **37**
- Each migration ran in its own transaction; a failed migration is fully rolled back.

## Failed migrations (verbatim error)

| # | File | Error |
|---|---|---|
| 011 | `20260420122129_ad63b663-4083-4695-896e-982f56320e05.sql` | policy "dorm_select" for table "dormitories" already exists |
| 012 | `20260420122238_5f5b27e4-7acd-4fed-b626-424a044b009a.sql` | policy "bc_select" for table "book_categories" already exists |
| 013 | `20260420122401_d9bf080a-ca95-4141-8204-62eea30f01d7.sql` | policy "so_select" for table "student_orders" already exists |
| 016 | `20260422000001_ai_chat_multilingual_system.sql` | column "session_id" does not exist |
| 017 | `20260422000002_ai_config_and_knowledge_base.sql` | relation "public.ai_config" does not exist |
| 021 | `20260423000003_fix_teacher_seeding.sql` | (see NOTICE output — failed inside DO block) |
| 025 | `20260428100000_innovation_overhaul.sql` | type "vector" does not exist |
| 029 | `20260430171355_20865fcf-279c-4a0a-917b-8f8f5947a107.sql` | type "vector" does not exist |
| 030 | `20260430171641_51456535-9ec6-47b6-ad46-8d25535c2cd5.sql` | relation "public.book_chunks" does not exist |
| 040 | `20260504050253_644bd6f8-eca7-48c9-ad70-efb36cd1b589.sql` | column tl.deleted_at does not exist |
| 041 | `20260504051650_55386fb2-853b-45bc-88a6-0d649ef4b390.sql` | function public.current_user_can_view_curator_group(uuid) does not exist |
| 052 | `20260514140556_867d2734-0d9d-4f99-9a09-e4c2b2b5965a.sql` | column tl.deleted_at does not exist |
| 059 | `20260708000002_data_exchange_infra.sql` | relation "public.ai_config" does not exist |
| 060 | `20260708000003_ai_ops_center.sql` | relation "public.ai_config" does not exist |
| 061 | `20260708000004_ai_prompt_seed.sql` | relation "public.ai_prompt_versions" does not exist |
| 065 | `20260713000001_student_orders_demo_seed.sql` | column "order_type" of relation "student_orders" does not exist |
| 092 | `20260903120000_ai_audit_phase1_cleanup.sql` | relation "public.ai_config" does not exist |
| 093 | `20260904040444_c98349d5-a0b1-4fa8-9758-8f1d327cb0a8.sql` | relation "public.ai_config" does not exist |
| 095 | `20260905090000_scheduling_rules_and_curriculum_link.sql` | relation "scheduling_rules" already exists |
| 098 | `20260905090736_f278ac82-9791-4ac6-b7a1-6c22ddbf97c2.sql` | relation "schedule_optimizer_runs" already exists |
| 100 | `20260905130000_schedule_optimizer_runs.sql` | relation "schedule_optimizer_runs" already exists |
| 101 | `20260905150000_schedule_version_workflow.sql` | type "schedule_version_status" already exists |
| 106 | `20260906090000_semester1_2026_group_curriculum_link.sql` | insert or update on table "group_schedule_configs" violates foreign key constraint "group_schedule_configs_group_id_fkey" |
| 113 | `20260907065812_62c520a0-c3fe-4f57-a16c-b998d52047fb.sql` | column tl.deleted_at does not exist |
| 114 | `20260907070058_e667f693-a08e-4050-af6f-0b479962987e.sql` | column tl.deleted_at does not exist |
| 117 | `20260907093000_cs201_real_students_TEMPLATE.sql` | insert or update on table "user_roles" violates foreign key constraint "user_roles_faculty_id_fkey" |
| 119 | `20260907122523_d9213a6b-1cac-4abd-9073-68406d5a12c1.sql` | column b.is_published does not exist |
| 122 | `20260907150000_teacher1_syllabus_content.sql` | insert or update on table "syllabus_topics" violates foreign key constraint "syllabus_topics_syllabus_id_fkey" |
| 124 | `20260907170000_fix_groq_deprecated_model.sql` | relation "public.ai_config" does not exist |
| 125 | `20260908000000_student1_current_semester_seed.sql` | column tl.deleted_at does not exist |
| 127 | `20260908020000_student1_complaints_seed.sql` | insert or update on table "complaints" violates foreign key constraint "complaints_submitter_id_fkey" |
| 129 | `20260908040000_teacher_loads_student_select_rls.sql` | column "deleted_at" does not exist |
| 132 | `20260909020000_profiles_select_parent_children.sql` | function public.can_view_profile_fast() does not exist |
| 140 | `20260909100000_teacher_availability_from_real_schedule.sql` | relation "public.teacher_availability" does not exist |
| 144 | `20260909160000_auto_archive_on_student_status_change.sql` | column "archive_type" of relation "archive_records" does not exist |
| 149 | `20260910104131_c4605845-6cde-415f-a5eb-8412039b2d13.sql` | type vector does not exist |
| 150 | `20260910120000_rag_language_filter_and_backfill.sql` | type vector does not exist |

## Replay vs live snapshot (`supabase/DATABASE_SCHEMA.json`)

```text
live tables 132 replay tables/views 123
MISSING_TABLES ['ai_config', 'ai_role_access', 'book_chapters', 'book_chunks', 'book_ingestion_jobs', 'chat_analytics', 'chat_knowledge_base', 'chat_sessions', 'language_settings', 'library_sources', 'teacher_availability']
EXTRA_TABLES ['chat_members', 'chats']
COLDIFF announcements missing ['expires_at', 'is_pinned'] extra []
COLDIFF archive_records missing ['archive_type', 'metadata'] extra ['archive_number', 'order_id', 'storage_location']
COLDIFF book_categories missing ['sort_order', 'updated_at'] extra ['deleted_at']
COLDIFF book_download_logs missing ['downloaded_at'] extra ['created_at']
COLDIFF books missing ['chunks_count', 'downloads_count', 'external_id', 'full_text', 'grade_level', 'ingestion_status', 'is_published', 'license', 'ocr_used', 'pages', 'parsed_at', 'provenance', 'publisher', 'source_filename', 'source_name', 'source_type', 'source_url', 'subject', 'uploaded_by'] extra ['download_count', 'is_public']
COLDIFF chat_messages missing ['confidence', 'detected_language', 'language', 'message_text', 'response_time_ms', 'role', 'session_id', 'tokens_used', 'user_id'] extra ['body', 'chat_id', 'file_url', 'is_deleted', 'sender_id', 'updated_at']
COLDIFF classrooms missing ['is_laboratory', 'specialized_subject_id'] extra []
COLDIFF dorm_applications missing [] extra ['priority_score']
COLDIFF dorm_beds missing ['notes'] extra []
COLDIFF dorm_payment_logs missing [] extra ['paid_at', 'student_id']
COLDIFF dorm_rooms missing ['updated_at'] extra ['deleted_at']
COLDIFF dormitories missing [] extra ['notes']
COLDIFF notifications missing ['link', 'updated_at'] extra ['entity_id', 'entity_type']
COLDIFF student_orders missing ['issued_at', 'issued_by', 'order_type'] extra ['approved_at', 'approved_by', 'executed_at', 'executed_by', 'type']
COLDIFF syllabi missing ['curriculum_analysis'] extra []
COLDIFF system_settings missing ['created_at', 'id'] extra []
COLDIFF teacher_book_submissions missing ['author', 'category_id'] extra []
COLDIFF teacher_loads missing ['deleted_at'] extra []
COLDIFF tests missing ['created_by', 'ends_at', 'notes', 'passing_score', 'starts_at', 'time_limit_min', 'total_questions'] extra ['description', 'duration_min', 'end_at', 'max_score', 'pass_score', 'start_at', 'teacher_id']
ENUMDIFF announcement_audience ['parents', 'staff', 'students', 'teachers'] []
MISSING_ENUM bed_status
ENUMDIFF book_submission_status ['pending'] ['submitted', 'under_review']
MISSING_ENUM chat_language
MISSING_ENUM chat_message_role
MISSING_ENUM chat_session_status
ENUMDIFF contract_status ['paid', 'pending'] []
ENUMDIFF notification_status ['archived'] ['dismissed']
ENUMDIFF order_status ['issued'] ['approved', 'submitted']
ENUMDIFF order_type ['enroll', 'expel', 'graduate', 'other', 'reinstate'] ['admission', 'expulsion', 'graduation', 'reinstatement']
ENUMDIFF submission_status ['not_submitted'] []
ENUMDIFF test_status ['scheduled'] ['sent']
MISSING_FUNCS ['can_view_profile_fast', 'create_chat_session', 'current_user_can_view_curator_group', 'current_user_can_view_curator_student', 'current_user_can_view_schedule_teacher', 'detect_message_language', 'log_chat_message', 'match_book_chunks', 'search_book_chunks_text', 'user_can_view_group_schedule']
```
