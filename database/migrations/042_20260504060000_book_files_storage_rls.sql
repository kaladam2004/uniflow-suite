-- Create book-files storage bucket (public so PDFs are readable via public URL)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'book-files',
  'book-files',
  true,
  52428800,  -- 50 MB
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['application/pdf'];

-- Drop old policies if any
DROP POLICY IF EXISTS "book_files_select"       ON storage.objects;
DROP POLICY IF EXISTS "book_files_insert_lib"   ON storage.objects;
DROP POLICY IF EXISTS "book_files_insert_teacher" ON storage.objects;
DROP POLICY IF EXISTS "book_files_delete"       ON storage.objects;

-- Anyone authenticated can read (bucket is public anyway)
CREATE POLICY "book_files_select"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'book-files');

-- Librarians and super_admin can upload anywhere in the bucket
CREATE POLICY "book_files_insert_lib"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'book-files'
  AND public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
);

-- Teachers can upload only into submissions/<their-uid>/ folder
CREATE POLICY "book_files_insert_teacher"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'book-files'
  AND (storage.foldername(name))[1] = 'submissions'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND public.has_any_role(auth.uid(), ARRAY['teacher']::app_role[])
);

-- Librarians/super_admin can delete any file; teachers can delete their own submissions
CREATE POLICY "book_files_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'book-files'
  AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
    OR (
      (storage.foldername(name))[1] = 'submissions'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

-- Librarians can update/upsert (needed for re-ingestion)
CREATE POLICY "book_files_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'book-files'
  AND public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
)
WITH CHECK (
  bucket_id = 'book-files'
  AND public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
);
