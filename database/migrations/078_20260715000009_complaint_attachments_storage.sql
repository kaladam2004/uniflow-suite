-- ============================================================================
-- Бакети замимаҳои шикоят (complaint-attachments)
--
-- Бар хилофи book-files/announcement-attachments (ошкоро), ин бакет
-- ХУСУСИСТ — мазмуни шикоят шахсист. Дастрасӣ тавассути signed URL.
-- Роҳи файл: <submitter_uid>/<complaintId>-<filename>
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'complaint-attachments',
  'complaint-attachments',
  false,
  20971520, -- 20 MB
  ARRAY['application/pdf','image/png','image/jpeg','image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY['application/pdf','image/png','image/jpeg','image/webp'];

DROP POLICY IF EXISTS "complaint_attachments_select" ON storage.objects;
CREATE POLICY "complaint_attachments_select" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'complaint-attachments'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager','librarian','dean','vice_dean','head_of_department']::app_role[])
  )
);

DROP POLICY IF EXISTS "complaint_attachments_insert" ON storage.objects;
CREATE POLICY "complaint_attachments_insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'complaint-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
