-- Attach triggers for auto-recompute and timestamps

-- updated_at triggers for all main tables
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles','user_roles','faculties','departments','groups','classrooms',
    'academic_years','semesters','subjects','curriculum_plans','curriculum_subjects',
    'students','schedule_lessons','lesson_instances','attendance','current_grades',
    'ratings','exams','exam_results','final_results','teacher_loads'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I;', t);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();', t);
  END LOOP;
END$$;

-- audit user_role changes
DROP TRIGGER IF EXISTS audit_user_roles ON public.user_roles;
CREATE TRIGGER audit_user_roles
AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.audit_user_role_change();

-- recompute final_result on rating change
DROP TRIGGER IF EXISTS rating_recompute ON public.ratings;
CREATE TRIGGER rating_recompute
AFTER INSERT OR UPDATE OR DELETE ON public.ratings
FOR EACH ROW EXECUTE FUNCTION public.trg_rating_recompute();

-- recompute final_result on exam_result change
DROP TRIGGER IF EXISTS exam_result_recompute ON public.exam_results;
CREATE TRIGGER exam_result_recompute
AFTER INSERT OR UPDATE OR DELETE ON public.exam_results
FOR EACH ROW EXECUTE FUNCTION public.trg_exam_result_recompute();

-- handle_new_user trigger on auth.users (idempotent)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Unique constraints needed for ON CONFLICT in recompute_final_result
ALTER TABLE public.final_results
  DROP CONSTRAINT IF EXISTS final_results_uniq;
ALTER TABLE public.final_results
  ADD CONSTRAINT final_results_uniq UNIQUE (student_id, subject_id, semester_id);

-- Unique constraint for ratings (one R1/R2 per student/subject/semester)
ALTER TABLE public.ratings
  DROP CONSTRAINT IF EXISTS ratings_uniq;
ALTER TABLE public.ratings
  ADD CONSTRAINT ratings_uniq UNIQUE (student_id, subject_id, semester_id, kind);

-- Unique constraint for attendance (one per student per lesson_instance)
ALTER TABLE public.attendance
  DROP CONSTRAINT IF EXISTS attendance_uniq;
ALTER TABLE public.attendance
  ADD CONSTRAINT attendance_uniq UNIQUE (lesson_instance_id, student_id);

-- Unique constraint for exam_results (one per student per exam)
ALTER TABLE public.exam_results
  DROP CONSTRAINT IF EXISTS exam_results_uniq;
ALTER TABLE public.exam_results
  ADD CONSTRAINT exam_results_uniq UNIQUE (exam_id, student_id);