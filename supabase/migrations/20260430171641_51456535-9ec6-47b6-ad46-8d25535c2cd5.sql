-- Add full-text search column
ALTER TABLE public.book_chunks
  ADD COLUMN IF NOT EXISTS content_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(content, ''))) STORED;

CREATE INDEX IF NOT EXISTS idx_book_chunks_tsv ON public.book_chunks USING GIN(content_tsv);

-- Text search function (no embedding required)
CREATE OR REPLACE FUNCTION public.search_book_chunks_text(
  query_text TEXT,
  match_count INT DEFAULT 8,
  filter_book_ids UUID[] DEFAULT NULL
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
  rank REAL
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  q tsquery;
BEGIN
  -- Build a permissive query: split words, OR them
  q := plainto_tsquery('simple', query_text);
  IF q IS NULL OR q::text = '' THEN
    RETURN;
  END IF;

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
    ts_rank(bc.content_tsv, q) AS rank
  FROM public.book_chunks bc
  JOIN public.books b ON b.id = bc.book_id
  WHERE bc.content_tsv @@ q
    AND b.deleted_at IS NULL
    AND b.is_published = true
    AND (filter_book_ids IS NULL OR bc.book_id = ANY(filter_book_ids))
  ORDER BY ts_rank(bc.content_tsv, q) DESC
  LIMIT match_count;
END;
$$;