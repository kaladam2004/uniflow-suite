-- ============================================================
-- SMART UMS — Profile hardening: rector read-only + person_documents
-- ============================================================
-- Part 1: two more tables (students, teacher_profiles) had 'rector'
-- bundled into their FOR ALL modify policy, granting write access
-- that contradicts the read-only Rector design (same bug class as
-- 20260709000001_rector_faculties_readonly.sql). super_admin and
-- the other legitimate management roles keep their existing rights.

DROP POLICY IF EXISTS "students_modify" ON public.students;
CREATE POLICY "students_modify" ON public.students
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','registrar','dean']::app_role[]));

DROP POLICY IF EXISTS "tp_modify" ON public.teacher_profiles;
CREATE POLICY "tp_modify"
  ON public.teacher_profiles FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','dean','head_of_department']::app_role[])
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','dean','head_of_department']::app_role[])
  );

-- ============================================================
-- Part 2: person_documents — real, minimal document-storage feature
-- shared by both the Teacher and Student profile pages ("Ҳуҷҷатҳо"
-- tab). One generic table keyed by profiles.user_id so it works for
-- either person type without duplicating schema.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.person_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  file_url    TEXT NOT NULL,
  file_type   TEXT,
  file_size   INTEGER,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.person_documents ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_person_documents_user ON public.person_documents(user_id);

-- Read: the person themself, or staff who can already see that person's
-- extended profile (mirrors tp_select's role list plus registrar for students).
CREATE POLICY "pd_select" ON public.person_documents FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[])
  );

-- Write: the person themself, or super_admin only — Rector explicitly excluded.
CREATE POLICY "pd_modify" ON public.person_documents FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.current_user_is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.current_user_is_super_admin());

-- ── Storage bucket (private — signed/authenticated access only) ──
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'person-documents',
  'person-documents',
  false,
  10485760,  -- 10 MB
  ARRAY['application/pdf','image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf','image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "person_documents_select" ON storage.objects;
DROP POLICY IF EXISTS "person_documents_insert" ON storage.objects;
DROP POLICY IF EXISTS "person_documents_delete" ON storage.objects;

-- Files are stored under <owner-user-id>/<filename>. Readable by the
-- owner or the same staff roles as the pd_select policy above.
CREATE POLICY "person_documents_select"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[])
  )
);

-- Only the owner or super_admin may upload/delete — Rector excluded.
CREATE POLICY "person_documents_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.current_user_is_super_admin()
  )
);

CREATE POLICY "person_documents_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.current_user_is_super_admin()
  )
);
