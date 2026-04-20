
-- Notification status enum
DO $$ BEGIN
  CREATE TYPE public.notification_status AS ENUM ('unread', 'read', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_type AS ENUM ('enroll', 'expel', 'academic_leave', 'reinstate', 'transfer', 'graduate', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM ('draft', 'issued', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  type TEXT NOT NULL DEFAULT 'info',
  link TEXT,
  status public.notification_status NOT NULL DEFAULT 'unread',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_own" ON public.notifications FOR ALL TO authenticated
  USING (user_id = auth.uid() OR current_user_is_super_admin())
  WITH CHECK (user_id = auth.uid() OR current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_notif_user_status ON public.notifications(user_id, status);
CREATE TRIGGER trg_notif_uat BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Student orders
CREATE TABLE IF NOT EXISTS public.student_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  order_number TEXT,
  order_type public.order_type NOT NULL,
  order_date DATE,
  effective_date DATE,
  reason TEXT,
  notes TEXT,
  status public.order_status NOT NULL DEFAULT 'draft',
  file_url TEXT,
  created_by UUID,
  issued_by UUID,
  issued_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.student_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "so_select" ON public.student_orders FOR SELECT TO authenticated
  USING (
    user_can_view_student(student_id)
    OR has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean','vice_dean']::app_role[])
  );
CREATE POLICY "so_modify" ON public.student_orders FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));
CREATE TRIGGER trg_so_uat BEFORE UPDATE ON public.student_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Archive records
CREATE TABLE IF NOT EXISTS public.archive_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  archive_type TEXT NOT NULL,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_by UUID,
  notes TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.archive_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ar_select" ON public.archive_records FOR SELECT TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean','vice_dean']::app_role[]));
CREATE POLICY "ar_modify" ON public.archive_records FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','registrar']::app_role[]));
