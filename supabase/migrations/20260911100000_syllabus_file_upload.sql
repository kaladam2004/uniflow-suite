-- ============================================================
-- Syllabus file upload: PDF/WORD alongside the manual-writing form
-- ============================================================
-- The syllabus editor (/teacher/syllabus and every other role's syllabus
-- route, all sharing SyllabusPage.tsx) only supported filling in the
-- structured section_* form fields. Teachers also need to be able to
-- attach a finished PDF/WORD file to the same syllabus record — one
-- attached file per syllabus (nullable, replaceable), not a separate
-- documents list, since it represents "the syllabus's official document".

ALTER TABLE public.syllabi
  ADD COLUMN IF NOT EXISTS file_path text,
  ADD COLUMN IF NOT EXISTS file_name text,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS file_size integer,
  ADD COLUMN IF NOT EXISTS file_uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS file_uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- ── Storage bucket (private — signed/authenticated access only) ──
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'syllabus-files',
  'syllabus-files',
  false,
  20971520, -- 20 MB
  ARRAY['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

-- Files are stored under <syllabus-id>/<filename>. Visibility/write rules
-- mirror syll_select/syll_modify (20260907130000_syllabus_rls_reassert.sql)
-- exactly, using the already-denormalized syllabi.teacher_id column for
-- ownership instead of re-joining teacher_loads.
DROP POLICY IF EXISTS "syllabus_files_select" ON storage.objects;
CREATE POLICY "syllabus_files_select" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'syllabus-files'
  AND EXISTS (
    SELECT 1 FROM public.syllabi s
    WHERE s.id::text = (storage.foldername(name))[1]
    AND (
      public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','academic_council']::app_role[])
      OR s.teacher_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid() AND ur.revoked_at IS NULL
          AND ur.role IN ('student','curator') AND ur.group_id = s.group_id
      )
    )
  )
);

DROP POLICY IF EXISTS "syllabus_files_insert" ON storage.objects;
CREATE POLICY "syllabus_files_insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'syllabus-files'
  AND EXISTS (
    SELECT 1 FROM public.syllabi s
    WHERE s.id::text = (storage.foldername(name))[1]
    AND (
      public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
      OR s.teacher_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "syllabus_files_delete" ON storage.objects;
CREATE POLICY "syllabus_files_delete" ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'syllabus-files'
  AND EXISTS (
    SELECT 1 FROM public.syllabi s
    WHERE s.id::text = (storage.foldername(name))[1]
    AND (
      public.has_any_role(auth.uid(), ARRAY['super_admin','head_of_department','dean','vice_dean']::app_role[])
      OR s.teacher_id = auth.uid()
    )
  )
);
