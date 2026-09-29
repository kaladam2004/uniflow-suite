-- Student profile "Ҳуҷҷатҳо" tab: curator (own group) and registrar should be
-- able to upload/delete a student's documents, not just the student
-- themself or super_admin (pd_modify / person_documents_insert /
-- person_documents_delete from 20260709000002 were too narrow). Also widen
-- accepted document types beyond PDF/images to match what the UI now offers
-- (Word/Excel/PowerPoint), per the curator's "тамоми намуди ҳуҷҷат" request.

-- 1) person_documents table: widen write access
DROP POLICY IF EXISTS "pd_modify" ON public.person_documents;
CREATE POLICY "pd_modify" ON public.person_documents FOR ALL TO authenticated
USING (
  user_id = auth.uid()
  OR public.current_user_is_super_admin()
  OR EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.user_id = person_documents.user_id
      AND s.deleted_at IS NULL
      AND (
        s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
        OR public.has_any_role(auth.uid(), ARRAY['registrar']::public.app_role[])
      )
  )
)
WITH CHECK (
  user_id = auth.uid()
  OR public.current_user_is_super_admin()
  OR EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.user_id = person_documents.user_id
      AND s.deleted_at IS NULL
      AND (
        s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
        OR public.has_any_role(auth.uid(), ARRAY['registrar']::public.app_role[])
      )
  )
);

-- 2) storage bucket: accept Word/Excel/PowerPoint alongside PDF/images
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf','image/jpeg','image/png','image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]
WHERE id = 'person-documents';

-- 3) storage.objects: same widened write access as (1), keyed by the
-- <owner-user-id>/<filename> path convention person_documents already uses.
DROP POLICY IF EXISTS "person_documents_insert" ON storage.objects;
CREATE POLICY "person_documents_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.user_id::text = (storage.foldername(name))[1]
        AND s.deleted_at IS NULL
        AND (
          s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
          OR public.has_any_role(auth.uid(), ARRAY['registrar']::public.app_role[])
        )
    )
  )
);

DROP POLICY IF EXISTS "person_documents_delete" ON storage.objects;
CREATE POLICY "person_documents_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.user_id::text = (storage.foldername(name))[1]
        AND s.deleted_at IS NULL
        AND (
          s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
          OR public.has_any_role(auth.uid(), ARRAY['registrar']::public.app_role[])
        )
    )
  )
);
