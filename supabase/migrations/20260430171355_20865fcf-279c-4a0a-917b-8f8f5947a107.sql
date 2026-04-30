-- Add fields to books
ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS full_text TEXT,
  ADD COLUMN IF NOT EXISTS ingestion_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS source_filename TEXT,
  ADD COLUMN IF NOT EXISTS parsed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS chunks_count INTEGER NOT NULL DEFAULT 0;

-- Chunks table with embeddings
CREATE TABLE IF NOT EXISTS public.book_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  page_number INTEGER,
  section_title TEXT,
  embedding vector(768),
  token_count INTEGER,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(book_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_book_chunks_book_id ON public.book_chunks(book_id);
CREATE INDEX IF NOT EXISTS idx_book_chunks_embedding ON public.book_chunks USING hnsw (embedding vector_cosine_ops);

ALTER TABLE public.book_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "bc_select_published"
ON public.book_chunks FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.books b
    WHERE b.id = book_chunks.book_id
      AND (b.is_published = true OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
      AND b.deleted_at IS NULL
  )
);

CREATE POLICY "bc_modify_librarian"
ON public.book_chunks FOR ALL
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));

-- Ingestion jobs
CREATE TABLE IF NOT EXISTS public.book_ingestion_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  chunks_total INTEGER NOT NULL DEFAULT 0,
  chunks_processed INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bij_book_id ON public.book_ingestion_jobs(book_id);

ALTER TABLE public.book_ingestion_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "bij_librarian_all"
ON public.book_ingestion_jobs FOR ALL
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[]));

CREATE TRIGGER trg_bij_uat BEFORE UPDATE ON public.book_ingestion_jobs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Match function
CREATE OR REPLACE FUNCTION public.match_book_chunks(
  query_embedding vector(768),
  match_count INT DEFAULT 8,
  filter_book_ids UUID[] DEFAULT NULL,
  similarity_threshold FLOAT DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  book_id UUID,
  book_title TEXT,
  book_author TEXT,
  chunk_index INTEGER,
  content TEXT,
  page_number INTEGER,
  section_title TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    bc.id,
    bc.book_id,
    b.title AS book_title,
    b.author AS book_author,
    bc.chunk_index,
    bc.content,
    bc.page_number,
    bc.section_title,
    1 - (bc.embedding <=> query_embedding) AS similarity
  FROM public.book_chunks bc
  JOIN public.books b ON b.id = bc.book_id
  WHERE bc.embedding IS NOT NULL
    AND b.deleted_at IS NULL
    AND b.is_published = true
    AND (filter_book_ids IS NULL OR bc.book_id = ANY(filter_book_ids))
    AND 1 - (bc.embedding <=> query_embedding) > similarity_threshold
  ORDER BY bc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Storage bucket for raw book files
INSERT INTO storage.buckets (id, name, public)
VALUES ('book-files', 'book-files', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "bf_librarian_all"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'book-files'
  AND public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
)
WITH CHECK (
  bucket_id = 'book-files'
  AND public.has_any_role(auth.uid(), ARRAY['super_admin','librarian']::app_role[])
);