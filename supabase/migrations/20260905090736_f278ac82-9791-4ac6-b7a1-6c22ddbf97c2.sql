-- ── announcements extensions ──
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'announcement',
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS campaign_id UUID,
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS requires_ack BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
DO $$ BEGIN
  ALTER TABLE public.announcements ADD CONSTRAINT announcements_category_check
    CHECK (category IN ('announcement','news','event','urgent','system'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.announcements ADD CONSTRAINT announcements_priority_check
    CHECK (priority IN ('low','normal','high','urgent'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS ix_announcements_campaign ON public.announcements(campaign_id);
CREATE INDEX IF NOT EXISTS ix_announcements_category ON public.announcements(category);

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id  UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_at  TIMESTAMPTZ,
  UNIQUE (announcement_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcement_reads TO authenticated;
GRANT ALL ON public.announcement_reads TO service_role;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "arr_insert_own" ON public.announcement_reads;
CREATE POLICY "arr_insert_own" ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "arr_update_own" ON public.announcement_reads;
CREATE POLICY "arr_update_own" ON public.announcement_reads FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "arr_select" ON public.announcement_reads;
CREATE POLICY "arr_select" ON public.announcement_reads FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id AND a.author_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[])
  );
CREATE INDEX IF NOT EXISTS ix_arr_announcement ON public.announcement_reads(announcement_id);
CREATE INDEX IF NOT EXISTS ix_arr_user ON public.announcement_reads(user_id);

CREATE OR REPLACE FUNCTION public.publish_scheduled_announcements()
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.announcements
  SET is_published = true, published_at = COALESCE(published_at, now())
  WHERE is_published = false AND archived_at IS NULL AND deleted_at IS NULL
    AND published_at IS NOT NULL AND published_at <= now();
$$;
REVOKE EXECUTE ON FUNCTION public.publish_scheduled_announcements() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "ann_att_select" ON storage.objects;
CREATE POLICY "ann_att_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'announcement-attachments');
DROP POLICY IF EXISTS "ann_att_insert" ON storage.objects;
CREATE POLICY "ann_att_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'announcement-attachments' AND public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[]));
DROP POLICY IF EXISTS "ann_att_delete" ON storage.objects;
CREATE POLICY "ann_att_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'announcement-attachments' AND public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[]));

-- ── teacher availability ──
CREATE TABLE IF NOT EXISTS public.teacher_availability (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  weekday     public.weekday NOT NULL,
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  UNIQUE (teacher_id, weekday, start_time)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_availability TO authenticated;
GRANT ALL ON public.teacher_availability TO service_role;
ALTER TABLE public.teacher_availability ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tav_select" ON public.teacher_availability;
CREATE POLICY "tav_select" ON public.teacher_availability FOR SELECT TO authenticated
  USING (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','registrar','head_of_department','academic_council']::app_role[])
  );
DROP POLICY IF EXISTS "tav_modify_own" ON public.teacher_availability;
CREATE POLICY "tav_modify_own" ON public.teacher_availability FOR ALL TO authenticated
  USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());
DROP POLICY IF EXISTS "tav_modify_managers" ON public.teacher_availability;
CREATE POLICY "tav_modify_managers" ON public.teacher_availability FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dean','vice_dean','head_of_department']::app_role[]));
DROP TRIGGER IF EXISTS update_teacher_availability_updated_at ON public.teacher_availability;
CREATE TRIGGER update_teacher_availability_updated_at
BEFORE UPDATE ON public.teacher_availability
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS is_laboratory BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS specialized_subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL;

-- ── legacy test bank ──
DO $$ BEGIN CREATE TYPE public.question_type AS ENUM ('multiple_choice','true_false','text','drag_drop'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.test_questions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id     UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  type        public.question_type NOT NULL DEFAULT 'multiple_choice',
  text        TEXT NOT NULL,
  image_url   TEXT,
  points      NUMERIC(4,1) NOT NULL DEFAULT 1,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_questions TO authenticated;
GRANT ALL ON public.test_questions TO service_role;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tq_select" ON public.test_questions;
CREATE POLICY "tq_select" ON public.test_questions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (
    t.created_by = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
    OR (t.status = 'active' AND EXISTS (SELECT 1 FROM public.students s WHERE s.group_id = t.group_id AND s.user_id = auth.uid()))
  )));
DROP POLICY IF EXISTS "tq_modify" ON public.test_questions;
CREATE POLICY "tq_modify" ON public.test_questions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (t.created_by = auth.uid() OR public.current_user_is_super_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (t.created_by = auth.uid() OR public.current_user_is_super_admin())));
CREATE INDEX IF NOT EXISTS ix_tq_test ON public.test_questions(test_id);

CREATE TABLE IF NOT EXISTS public.test_options (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.test_questions(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  is_correct  BOOLEAN NOT NULL DEFAULT false,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_options TO authenticated;
GRANT ALL ON public.test_options TO service_role;
ALTER TABLE public.test_options ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "to_select" ON public.test_options;
CREATE POLICY "to_select" ON public.test_options FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_questions tq JOIN public.tests t ON t.id = tq.test_id
    WHERE tq.id = question_id AND (
      t.created_by = auth.uid()
      OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
      OR (t.status = 'active' AND EXISTS (SELECT 1 FROM public.students s WHERE s.group_id = t.group_id AND s.user_id = auth.uid()))
    )));
DROP POLICY IF EXISTS "to_modify" ON public.test_options;
CREATE POLICY "to_modify" ON public.test_options FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_questions tq JOIN public.tests t ON t.id = tq.test_id
    WHERE tq.id = question_id AND (t.created_by = auth.uid() OR public.current_user_is_super_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.test_questions tq JOIN public.tests t ON t.id = tq.test_id
    WHERE tq.id = question_id AND (t.created_by = auth.uid() OR public.current_user_is_super_admin())));
CREATE INDEX IF NOT EXISTS ix_to_question ON public.test_options(question_id);

CREATE TABLE IF NOT EXISTS public.test_attempts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id      UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  student_id   UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  score        NUMERIC(5,2),
  is_passed    BOOLEAN,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(test_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_attempts TO authenticated;
GRANT ALL ON public.test_attempts TO service_role;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ta_select" ON public.test_attempts;
CREATE POLICY "ta_select" ON public.test_attempts FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id)
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
    OR EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND t.created_by = auth.uid()));
DROP POLICY IF EXISTS "ta_student_insert" ON public.test_attempts;
CREATE POLICY "ta_student_insert" ON public.test_attempts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid()));
DROP POLICY IF EXISTS "ta_student_update" ON public.test_attempts;
CREATE POLICY "ta_student_update" ON public.test_attempts FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[]))
  WITH CHECK (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[]));
CREATE INDEX IF NOT EXISTS ix_ta_test ON public.test_attempts(test_id);