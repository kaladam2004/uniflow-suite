-- ============================================================
-- SMART UMS — Part 2 Migration
-- Library + Dormitory + Tests + Archive + Notifications + Chat
-- ============================================================

-- ============================================================
-- 1. LIBRARY
-- ============================================================

DO $$ BEGIN CREATE TYPE public.book_submission_status AS ENUM ('submitted','under_review','approved','rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.book_categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_tg    TEXT NOT NULL,
  name_ru    TEXT NOT NULL,
  parent_id  UUID REFERENCES public.book_categories(id) ON DELETE SET NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.book_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bc_select" ON public.book_categories FOR SELECT TO authenticated USING (deleted_at IS NULL OR public.current_user_is_super_admin());
CREATE POLICY "bc_modify" ON public.book_categories FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));

CREATE TABLE IF NOT EXISTS public.books (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  author        TEXT,
  isbn          TEXT,
  category_id   UUID REFERENCES public.book_categories(id) ON DELETE SET NULL,
  description   TEXT,
  publish_year  SMALLINT,
  language      TEXT NOT NULL DEFAULT 'tg',
  cover_url     TEXT,
  file_url      TEXT,
  is_public     BOOLEAN NOT NULL DEFAULT false,
  download_count INTEGER NOT NULL DEFAULT 0,
  deleted_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_bk_updated BEFORE UPDATE ON public.books FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "bk_select" ON public.books FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND (is_public = true OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian','teacher','dean','vice_dean','rector']::app_role[])));
CREATE POLICY "bk_modify" ON public.books FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));

CREATE TABLE IF NOT EXISTS public.teacher_book_submissions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  file_url     TEXT NOT NULL,
  status       public.book_submission_status NOT NULL DEFAULT 'submitted',
  reviewed_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at  TIMESTAMPTZ,
  review_notes TEXT,
  book_id      UUID REFERENCES public.books(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.teacher_book_submissions ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_tbs_updated BEFORE UPDATE ON public.teacher_book_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "tbs_select" ON public.teacher_book_submissions FOR SELECT TO authenticated
  USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian','dean']::app_role[]));
CREATE POLICY "tbs_modify" ON public.teacher_book_submissions FOR ALL TO authenticated
  USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
  WITH CHECK (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));

CREATE TABLE IF NOT EXISTS public.book_download_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id    UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.book_download_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bdl_select" ON public.book_download_logs FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));
CREATE POLICY "bdl_insert" ON public.book_download_logs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE INDEX IF NOT EXISTS ix_bdl_book ON public.book_download_logs(book_id);

-- ============================================================
-- 2. DORMITORY
-- ============================================================

DO $$ BEGIN CREATE TYPE public.dorm_app_status AS ENUM ('submitted','under_review','approved','rejected','waitlisted','allocated'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.dorm_bed_status AS ENUM ('free','occupied','reserved','maintenance'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.dormitories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  address     TEXT,
  total_rooms INTEGER NOT NULL DEFAULT 0,
  manager_id  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes       TEXT,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_dorm_updated BEFORE UPDATE ON public.dormitories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "dorm_select" ON public.dormitories FOR SELECT TO authenticated USING (deleted_at IS NULL OR public.current_user_is_super_admin());
CREATE POLICY "dorm_modify" ON public.dormitories FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager','rector']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager','rector']::app_role[]));

CREATE TABLE IF NOT EXISTS public.dorm_rooms (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
  room_number  TEXT NOT NULL,
  floor        SMALLINT,
  capacity     SMALLINT NOT NULL DEFAULT 2,
  gender       TEXT NOT NULL DEFAULT 'any' CHECK(gender IN ('male','female','any')),
  notes        TEXT,
  deleted_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(dormitory_id, room_number)
);
ALTER TABLE public.dorm_rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dr_select" ON public.dorm_rooms FOR SELECT TO authenticated USING (deleted_at IS NULL OR public.current_user_is_super_admin());
CREATE POLICY "dr_modify" ON public.dorm_rooms FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TABLE IF NOT EXISTS public.dorm_beds (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id    UUID NOT NULL REFERENCES public.dorm_rooms(id) ON DELETE CASCADE,
  bed_number TEXT NOT NULL,
  status     public.dorm_bed_status NOT NULL DEFAULT 'free',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(room_id, bed_number)
);
ALTER TABLE public.dorm_beds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "db_select" ON public.dorm_beds FOR SELECT TO authenticated USING (true);
CREATE POLICY "db_modify" ON public.dorm_beds FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TABLE IF NOT EXISTS public.dorm_applications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  status        public.dorm_app_status NOT NULL DEFAULT 'submitted',
  reason        TEXT,
  priority_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  reviewed_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at   TIMESTAMPTZ,
  review_notes  TEXT,
  deleted_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dorm_applications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_da_updated BEFORE UPDATE ON public.dorm_applications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "da_select" ON public.dorm_applications FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager','dean','vice_dean','curator']::app_role[]));
CREATE POLICY "da_student_insert" ON public.dorm_applications FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));
CREATE POLICY "da_modify" ON public.dorm_applications FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));
CREATE INDEX IF NOT EXISTS ix_da_student ON public.dorm_applications(student_id);

CREATE TABLE IF NOT EXISTS public.dorm_allocations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.dorm_applications(id) ON DELETE CASCADE,
  student_id     UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  bed_id         UUID NOT NULL REFERENCES public.dorm_beds(id) ON DELETE RESTRICT,
  start_date     DATE NOT NULL,
  end_date       DATE,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(bed_id, is_active) -- only one active allocation per bed
);
ALTER TABLE public.dorm_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dalloc_select" ON public.dorm_allocations FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));
CREATE POLICY "dalloc_modify" ON public.dorm_allocations FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TABLE IF NOT EXISTS public.dorm_payment_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES public.dorm_allocations(id) ON DELETE CASCADE,
  student_id   UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  amount       NUMERIC(10,2) NOT NULL,
  paid_at      DATE NOT NULL,
  method       TEXT NOT NULL DEFAULT 'cash',
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dorm_payment_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dpl_select" ON public.dorm_payment_logs FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id) OR public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));
CREATE POLICY "dpl_modify" ON public.dorm_payment_logs FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

-- ============================================================
-- 3. TESTS
-- ============================================================

DO $$ BEGIN CREATE TYPE public.question_type AS ENUM ('multiple_choice','true_false','text','drag_drop'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.test_status AS ENUM ('draft','sent','active','completed','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.tests (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id   UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  group_id     UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  semester_id  UUID REFERENCES public.semesters(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  description  TEXT,
  duration_min SMALLINT NOT NULL DEFAULT 60,
  max_score    NUMERIC(5,2) NOT NULL DEFAULT 100,
  pass_score   NUMERIC(5,2) NOT NULL DEFAULT 50,
  status       public.test_status NOT NULL DEFAULT 'draft',
  start_at     TIMESTAMPTZ,
  end_at       TIMESTAMPTZ,
  deleted_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_test_updated BEFORE UPDATE ON public.tests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "tst_select" ON public.tests FOR SELECT TO authenticated
  USING (teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin','dean','vice_dean']::app_role[])
    OR (status IN ('active') AND EXISTS (
      SELECT 1 FROM public.students s WHERE s.group_id = tests.group_id AND s.user_id = auth.uid()
    ))
  );
CREATE POLICY "tst_modify" ON public.tests FOR ALL TO authenticated
  USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[]))
  WITH CHECK (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[]));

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
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tq_select" ON public.test_questions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (
    t.teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
    OR (t.status = 'active' AND EXISTS (SELECT 1 FROM public.students s WHERE s.group_id = t.group_id AND s.user_id = auth.uid()))
  )));
CREATE POLICY "tq_modify" ON public.test_questions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (t.teacher_id = auth.uid() OR public.current_user_is_super_admin())));

CREATE TABLE IF NOT EXISTS public.test_options (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.test_questions(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  is_correct  BOOLEAN NOT NULL DEFAULT false,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.test_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "to_select" ON public.test_options FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_questions tq JOIN public.tests t ON t.id = tq.test_id WHERE tq.id = question_id AND (
    t.teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
    OR (t.status = 'active' AND EXISTS (SELECT 1 FROM public.students s WHERE s.group_id = t.group_id AND s.user_id = auth.uid()))
  )));
CREATE POLICY "to_modify" ON public.test_options FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.test_questions tq JOIN public.tests t ON t.id = tq.test_id WHERE tq.id = question_id AND (t.teacher_id = auth.uid() OR public.current_user_is_super_admin())));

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
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ta_select" ON public.test_attempts FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id)
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[])
    OR EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND t.teacher_id = auth.uid())
  );
CREATE POLICY "ta_student_insert" ON public.test_attempts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid()));
CREATE POLICY "ta_student_update" ON public.test_attempts FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','test_center_admin']::app_role[]));
CREATE INDEX IF NOT EXISTS ix_ta_test ON public.test_attempts(test_id);

-- ============================================================
-- 4. ARCHIVE / REGISTRAR ORDERS
-- ============================================================

DO $$ BEGIN CREATE TYPE public.order_status AS ENUM ('draft','submitted','approved','executed','archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.order_type AS ENUM ('admission','expulsion','transfer','academic_leave','graduation','reinstatement'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_orders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  type          public.order_type NOT NULL,
  status        public.order_status NOT NULL DEFAULT 'draft',
  order_number  TEXT,
  order_date    DATE,
  reason        TEXT,
  effective_date DATE,
  approved_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at   TIMESTAMPTZ,
  executed_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  executed_at   TIMESTAMPTZ,
  notes         TEXT,
  file_url      TEXT,
  created_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  deleted_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.student_orders ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_so_updated BEFORE UPDATE ON public.student_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "so_select" ON public.student_orders FOR SELECT TO authenticated
  USING (public.user_can_view_student(student_id)
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','rector','dean','vice_dean']::app_role[]));
CREATE POLICY "so_modify" ON public.student_orders FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean','vice_dean']::app_role[]));
CREATE INDEX IF NOT EXISTS ix_so_student ON public.student_orders(student_id);

-- Trigger: update student status when order executed
CREATE OR REPLACE FUNCTION public.trg_order_execute_student_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'executed' AND OLD.status <> 'executed' THEN
    CASE NEW.type
      WHEN 'expulsion'      THEN UPDATE public.students SET status = 'expelled'       WHERE id = NEW.student_id;
      WHEN 'graduation'     THEN UPDATE public.students SET status = 'graduated'      WHERE id = NEW.student_id;
      WHEN 'academic_leave' THEN UPDATE public.students SET status = 'academic_leave' WHERE id = NEW.student_id;
      WHEN 'transfer'       THEN UPDATE public.students SET status = 'transferred'    WHERE id = NEW.student_id;
      WHEN 'admission'      THEN UPDATE public.students SET status = 'active'         WHERE id = NEW.student_id;
      WHEN 'reinstatement'  THEN UPDATE public.students SET status = 'active'         WHERE id = NEW.student_id;
      ELSE NULL;
    END CASE;
  END IF;
  RETURN NEW;
END;$$;
CREATE TRIGGER trg_order_execute
AFTER UPDATE ON public.student_orders
FOR EACH ROW EXECUTE FUNCTION public.trg_order_execute_student_status();

CREATE TABLE IF NOT EXISTS public.archive_records (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  order_id      UUID REFERENCES public.student_orders(id) ON DELETE SET NULL,
  archive_number TEXT,
  archived_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  storage_location TEXT,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.archive_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ar_select" ON public.archive_records FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','rector','dean']::app_role[]));
CREATE POLICY "ar_modify" ON public.archive_records FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));

-- ============================================================
-- 5. NOTIFICATIONS
-- ============================================================

DO $$ BEGIN CREATE TYPE public.notification_status AS ENUM ('unread','read','dismissed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  body        TEXT,
  type        TEXT NOT NULL DEFAULT 'info', -- info / warning / success / error
  entity_type TEXT,
  entity_id   UUID,
  status      public.notification_status NOT NULL DEFAULT 'unread',
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_select" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notif_update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE INDEX IF NOT EXISTS ix_notif_user ON public.notifications(user_id, status);

-- Auto-notify trigger on contract status change
CREATE OR REPLACE FUNCTION public.trg_notify_contract_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user_id UUID;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT s.user_id INTO v_user_id FROM public.students s WHERE s.id = NEW.student_id;
    IF v_user_id IS NOT NULL THEN
      INSERT INTO public.notifications(user_id, title, body, type, entity_type, entity_id)
      VALUES (v_user_id,
        'Шартномаи шумо навсозӣ шуд',
        'Ҳолати нав: ' || NEW.status::text,
        CASE NEW.status WHEN 'verified' THEN 'success' WHEN 'rejected' THEN 'error' ELSE 'info' END,
        'student_contracts', NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;$$;
CREATE TRIGGER trg_contract_notify
AFTER UPDATE ON public.student_contracts
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_contract_change();

-- ============================================================
-- 6. CHAT / MESSAGES
-- ============================================================

DO $$ BEGIN CREATE TYPE public.chat_type AS ENUM ('group','direct','announcement'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.chats (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type        public.chat_type NOT NULL DEFAULT 'group',
  name        TEXT,
  group_id    UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  faculty_id  UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  created_by  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.chat_members (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id  UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role     TEXT NOT NULL DEFAULT 'member', -- admin / member
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(chat_id, user_id)
);
ALTER TABLE public.chat_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id    UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  sender_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  file_url   TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_cm_updated BEFORE UPDATE ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS ix_cm_chat ON public.chat_messages(chat_id, created_at DESC);

-- Chat RLS: members only
CREATE POLICY "ch_select" ON public.chats FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND (
    public.current_user_is_super_admin()
    OR EXISTS (SELECT 1 FROM public.chat_members cm WHERE cm.chat_id = id AND cm.user_id = auth.uid())
  ));
CREATE POLICY "ch_insert" ON public.chats FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

CREATE POLICY "cm_select" ON public.chat_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_is_super_admin()
    OR EXISTS (SELECT 1 FROM public.chat_members cm2 WHERE cm2.chat_id = chat_id AND cm2.user_id = auth.uid()));
CREATE POLICY "cm_insert" ON public.chat_members FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.chats c WHERE c.id = chat_id AND (c.created_by = auth.uid() OR public.current_user_is_super_admin())));

CREATE POLICY "msg_select" ON public.chat_messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chat_members cm WHERE cm.chat_id = chat_id AND cm.user_id = auth.uid())
    OR public.current_user_is_super_admin());
CREATE POLICY "msg_insert" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.chat_members cm WHERE cm.chat_id = chat_id AND cm.user_id = auth.uid()));
CREATE POLICY "msg_update" ON public.chat_messages FOR UPDATE TO authenticated
  USING (sender_id = auth.uid());

-- ============================================================
-- 7. SYSTEM SETTINGS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.system_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL DEFAULT '{}',
  description TEXT,
  updated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ss_select" ON public.system_settings FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));
CREATE POLICY "ss_modify" ON public.system_settings FOR ALL TO authenticated
  USING (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- Default settings
INSERT INTO public.system_settings (key, value, description) VALUES
  ('university_name', '{"tg":"Донишгоҳи давлатӣ","ru":"Государственный университет"}', 'University name'),
  ('rector_approval_required', '{"expulsion":true}', 'Which workflows require rector approval'),
  ('exam_block_unverified_contract', '{"enabled":true}', 'Block exam access for unverified contracts'),
  ('nb_threshold_pct', '{"value":50}', 'Attendance percentage below which NB is declared')
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- 8. EXAM ELIGIBILITY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.student_exam_eligible(_student_id UUID, _semester_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_block_setting BOOLEAN;
  v_contract_status public.contract_status;
BEGIN
  -- Check system setting
  SELECT (value->>'enabled')::boolean INTO v_block_setting
  FROM public.system_settings WHERE key = 'exam_block_unverified_contract';

  IF NOT COALESCE(v_block_setting, true) THEN RETURN true; END IF;

  -- Check contract status for current academic year
  SELECT sc.status INTO v_contract_status
  FROM public.student_contracts sc
  JOIN public.academic_years ay ON ay.is_current = true
  WHERE sc.student_id = _student_id AND sc.academic_year_id = ay.id
  LIMIT 1;

  RETURN COALESCE(v_contract_status = 'verified', false);
END;
$$;
