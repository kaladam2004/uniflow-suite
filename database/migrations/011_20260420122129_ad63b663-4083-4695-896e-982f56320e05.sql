
-- Extend announcement_audience enum
ALTER TYPE public.announcement_audience ADD VALUE IF NOT EXISTS 'students';
ALTER TYPE public.announcement_audience ADD VALUE IF NOT EXISTS 'teachers';
ALTER TYPE public.announcement_audience ADD VALUE IF NOT EXISTS 'parents';
ALTER TYPE public.announcement_audience ADD VALUE IF NOT EXISTS 'staff';

-- Add missing columns to announcements
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Dormitory enums
DO $$ BEGIN
  CREATE TYPE public.bed_status AS ENUM ('free', 'occupied', 'reserved', 'maintenance');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.dorm_app_status AS ENUM ('submitted', 'under_review', 'approved', 'rejected', 'waitlisted', 'allocated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Dormitories
CREATE TABLE IF NOT EXISTS public.dormitories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  total_rooms INT NOT NULL DEFAULT 0,
  manager_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dorm_select" ON public.dormitories FOR SELECT TO authenticated USING (true);
CREATE POLICY "dorm_modify" ON public.dormitories FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]));

CREATE TRIGGER trg_dormitories_uat BEFORE UPDATE ON public.dormitories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Dorm rooms
CREATE TABLE IF NOT EXISTS public.dorm_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  floor INT,
  capacity INT NOT NULL DEFAULT 2,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dormitory_id, room_number)
);
ALTER TABLE public.dorm_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "drm_select" ON public.dorm_rooms FOR SELECT TO authenticated USING (true);
CREATE POLICY "drm_modify" ON public.dorm_rooms FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TRIGGER trg_dorm_rooms_uat BEFORE UPDATE ON public.dorm_rooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Dorm beds
CREATE TABLE IF NOT EXISTS public.dorm_beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.dorm_rooms(id) ON DELETE CASCADE,
  bed_number TEXT NOT NULL,
  status public.bed_status NOT NULL DEFAULT 'free',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, bed_number)
);
ALTER TABLE public.dorm_beds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dbd_select" ON public.dorm_beds FOR SELECT TO authenticated USING (true);
CREATE POLICY "dbd_modify" ON public.dorm_beds FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TRIGGER trg_dorm_beds_uat BEFORE UPDATE ON public.dorm_beds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Dorm applications
CREATE TABLE IF NOT EXISTS public.dorm_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES public.academic_years(id),
  reason TEXT,
  status public.dorm_app_status NOT NULL DEFAULT 'submitted',
  review_notes TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dorm_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dap_select" ON public.dorm_applications FOR SELECT TO authenticated
  USING (
    user_can_view_student(student_id)
    OR has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager','rector','dean','vice_dean','curator']::app_role[])
  );

CREATE POLICY "dap_insert" ON public.dorm_applications FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.user_id = auth.uid())
    OR has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[])
  );

CREATE POLICY "dap_update" ON public.dorm_applications FOR UPDATE TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE POLICY "dap_delete" ON public.dorm_applications FOR DELETE TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TRIGGER trg_dorm_apps_uat BEFORE UPDATE ON public.dorm_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Dorm allocations
CREATE TABLE IF NOT EXISTS public.dorm_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES public.dorm_applications(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  bed_id UUID NOT NULL REFERENCES public.dorm_beds(id),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.dorm_allocations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dal_select" ON public.dorm_allocations FOR SELECT TO authenticated
  USING (
    user_can_view_student(student_id)
    OR has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager','rector','dean','vice_dean','curator']::app_role[])
  );

CREATE POLICY "dal_modify" ON public.dorm_allocations FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','dormitory_manager']::app_role[]));

CREATE TRIGGER trg_dorm_alloc_uat BEFORE UPDATE ON public.dorm_allocations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Foreign keys for proper PostgREST joins (profiles to students, contract_status_history to profiles)
-- These don't physically exist but we add them so frontend can join
DO $$ BEGIN
  ALTER TABLE public.students
    ADD CONSTRAINT students_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES auth.users(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
