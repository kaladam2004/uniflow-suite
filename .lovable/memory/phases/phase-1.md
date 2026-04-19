---
name: phase-1
description: Phase 1 (Organization + Registrar) — full DB for Phases 1–6 plus UI for Phase 1
type: feature
---
# Phase 1 Status — completed in this loop

## Database (Phases 1–6 ALL deployed)
- ENUMs: study_form, funding_type, student_status, classroom_type, semester_type, exam_type, curriculum_status, weekday, week_type, attendance_status, grade_kind, rating_kind, exam_session
- Tables: classrooms, academic_years, semesters, students, subjects, curriculum_plans, curriculum_subjects, teacher_loads, time_slots (seeded 7 pairs 08:00–20:00), schedule_lessons, lesson_instances, attendance, current_grades, ratings, exams, exam_results, final_results
- Conflict prevention: unique partial indexes on schedule_lessons (group, teacher, classroom × semester+weekday+slot+week_type)
- Final result trigger: `recompute_final_result()` runs on ratings + exam_results AFTER changes, applies formula `((R1+R2)/4 - 1) + (E/2 + 1)`, clamps 0–100, sets letter (A/B/C/D/F), is_passed >= 50
- RLS: super_admin full; teacher = own lessons; student = self via `user_can_view_student()`; dean/vice_dean = faculty scope

## UI built
- /admin/departments, /admin/groups, /admin/classrooms, /admin/calendar (years+semesters in one page), /students (registrar with edge function `admin-create-student` returning temp password)
- Edge function: supabase/functions/admin-create-student (verify_jwt=true, allowed roles: super_admin/rector/registrar/dean)
- Helpers: src/lib/enums.ts (enum arrays + useEnumLabels hook + letterGradeColor), src/components/PageHeader.tsx
- i18n: tg.json + ru.json fully translated for all 6 phases

## Pending UI (Phases 2–6)
- SubjectsPage, CurriculumPlansPage (with curriculum_subjects)
- SchedulePage (week grid + create lesson with conflict feedback)
- JournalPage (teacher: pick group/subject/date → attendance + grades)
- RatingsPage (R1/R2 entry per group/subject with lock)
- ExamsPage + ResultsPage (exam_results entry, final_results read-only)
