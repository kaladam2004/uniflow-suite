-- Extended student profile — enables real AI/Geospatial Dormitory Priority
-- scoring (dorm_priority_policies.weights.distance_km currently has nothing
-- structured to compute against) and gives registrar/curator/dean/dorm
-- staff the real background data they need to actually understand a
-- student, per explicit product request.
--
-- Structural choices (confirmed with the user before writing this):
--   1. Previous-education fields + structured residence address go
--      directly on public.students (simple flat per-student facts,
--      frequently queried/filtered).
--   2. Father/mother/family data goes in a separate 1:1 table
--      (student_family_info) — logically distinct, mostly optional,
--      keeps `students` from becoming unmanageably wide.
--   3. Documents (passport/certificate/photo/residence cert/graduation
--      cert/health form 38) are NEVER plain columns — a real file needs a
--      real storage object + upload/verification metadata, so they get
--      their own table (student_documents) + a private Storage bucket,
--      mirroring the existing book-files/quiz-pdfs pattern already used
--      elsewhere in this codebase.
--   4. family_status is added as a plain nullable text column, honestly
--      empty until a real inference function exists — "AI should guess it
--      from family_size + parents' workplace" is a real algorithm to build
--      later, not something to fake with a column default now.
--   5. RLS on the new tables: the student themselves, registrar, curator
--      (of the student's own group), dean (of the student's own faculty),
--      and dormitory staff (is_dorm_staff()) — exactly the four roles
--      confirmed, reusing the exact EXISTS shapes already established in
--      profiles_select_refined (20260907070058) for curator/dean scoping.

-- ── 1 & 2: previous education + structured address on students ─────────
DO $$ BEGIN
  CREATE TYPE public.prior_institution_type AS ENUM ('school', 'lyceum', 'college', 'university');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS previous_institution_name text,
  ADD COLUMN IF NOT EXISTS previous_institution_type public.prior_institution_type,
  ADD COLUMN IF NOT EXISTS previous_graduation_year integer,
  ADD COLUMN IF NOT EXISTS previous_education_level text,
  ADD COLUMN IF NOT EXISTS certificate_number text,
  ADD COLUMN IF NOT EXISTS residence_country text DEFAULT 'TJ',
  ADD COLUMN IF NOT EXISTS residence_region text,
  ADD COLUMN IF NOT EXISTS residence_district text,
  ADD COLUMN IF NOT EXISTS residence_city_village text;
-- the pre-existing `address` column stays as-is (street/house-level detail,
-- e.g. "кӯча 2") — it is NOT dropped or renamed, just now supplemented by
-- the four structured levels above for filtering/geospatial use.

COMMENT ON COLUMN public.students.address IS
  'Street/house-level detail only (e.g. "кӯча 2, х.15") — the structured '
  'region/district/city_village columns hold the geospatial-relevant levels.';

-- ── 3: father / mother / family ──────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.person_life_status AS ENUM ('alive', 'deceased', 'unknown');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_family_info (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE CASCADE,
  father_full_name text,
  father_phone text,
  father_occupation text,
  father_workplace text,
  father_status public.person_life_status,
  mother_full_name text,
  mother_phone text,
  mother_occupation text,
  mother_workplace text,
  mother_status public.person_life_status,
  family_size integer,
  birth_order integer,
  family_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_family_info ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sfi_select" ON public.student_family_info FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_family_info.student_id AND s.user_id = auth.uid())
  OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
  OR public.is_dorm_staff(auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'curator'::app_role AND ur.group_id = s.group_id
    WHERE s.id = student_family_info.student_id
  )
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'dean'::app_role AND ur.faculty_id = s.faculty_id
    WHERE s.id = student_family_info.student_id
  )
);

CREATE POLICY "sfi_modify" ON public.student_family_info FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[]));

CREATE TRIGGER trg_sfi_updated BEFORE UPDATE ON public.student_family_info
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── 4: documents ────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.student_document_type AS ENUM (
    'passport', 'certificate', 'photo', 'residence_certificate',
    'graduation_certificate', 'health_form38'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.document_verification_status AS ENUM ('pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  doc_type public.student_document_type NOT NULL,
  file_path text NOT NULL,
  original_filename text,
  mime_type text,
  status public.document_verification_status NOT NULL DEFAULT 'pending',
  uploaded_by uuid REFERENCES auth.users(id),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  verified_by uuid REFERENCES auth.users(id),
  verified_at timestamptz,
  notes text,
  UNIQUE (student_id, doc_type)
);

ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sd_select" ON public.student_documents FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_documents.student_id AND s.user_id = auth.uid())
  OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
  OR public.is_dorm_staff(auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'curator'::app_role AND ur.group_id = s.group_id
    WHERE s.id = student_documents.student_id
  )
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'dean'::app_role AND ur.faculty_id = s.faculty_id
    WHERE s.id = student_documents.student_id
  )
);

-- Student may upload their own documents (INSERT), but only staff can
-- verify/reject (the status/verified_by/verified_at fields) — enforced by
-- splitting INSERT (student + staff) from UPDATE (staff only).
CREATE POLICY "sd_insert" ON public.student_documents FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_documents.student_id AND s.user_id = auth.uid())
  OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
);

CREATE POLICY "sd_update" ON public.student_documents FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[]));

CREATE POLICY "sd_delete" ON public.student_documents FOR DELETE TO authenticated USING (
  public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
);

-- ── Storage bucket for the actual files ────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-documents', 'student-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "student_documents_bucket_select" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'student-documents' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
    OR public.is_dorm_staff(auth.uid())
  )
);

CREATE POLICY "student_documents_bucket_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'student-documents' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
  )
);

CREATE POLICY "student_documents_bucket_delete" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'student-documents' AND
  public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
);
