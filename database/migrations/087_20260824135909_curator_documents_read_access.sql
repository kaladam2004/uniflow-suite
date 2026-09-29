-- The previous migration (20260824133636) widened person_documents write
-- access (pd_modify, storage insert/delete) to curator+registrar, but
-- missed the READ side — pd_select and the storage SELECT policy still
-- didn't include curator at all. That's why upload worked but opening/
-- previewing a document ("Хато ҳангоми кушодани ҳуҷҷат") failed:
-- createSignedUrl needs SELECT on the storage.objects row via RLS.

DROP POLICY IF EXISTS "pd_select" ON public.person_documents;
CREATE POLICY "pd_select" ON public.person_documents FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[])
  OR EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.user_id = person_documents.user_id
      AND s.deleted_at IS NULL
      AND s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
  )
);

DROP POLICY IF EXISTS "person_documents_select" ON storage.objects;
CREATE POLICY "person_documents_select"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'person-documents'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[])
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.user_id::text = (storage.foldername(name))[1]
        AND s.deleted_at IS NULL
        AND s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
    )
  )
);
