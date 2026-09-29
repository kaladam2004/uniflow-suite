-- Adds an optional book-language filter to both retrieval RPCs used by the
-- library RAG feature (books.language already exists but was never
-- joined/filterable at query time). Default NULL preserves today's
-- behavior exactly (no filtering) — callers opt in explicitly.

DROP FUNCTION IF EXISTS public.match_book_chunks(vector, integer, uuid[], double precision);
CREATE OR REPLACE FUNCTION public.match_book_chunks(
  query_embedding vector,
  match_count integer DEFAULT 8,
  filter_book_ids uuid[] DEFAULT NULL::uuid[],
  similarity_threshold double precision DEFAULT 0.3,
  filter_language text DEFAULT NULL::text
)
RETURNS TABLE(id uuid, book_id uuid, book_title text, book_author text, chunk_index integer, content text, page_number integer, section_title text, chapter_title text, source_name text, source_url text, similarity double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT bc.id, bc.book_id, b.title, b.author, bc.chunk_index, bc.content, bc.page_number, bc.section_title,
         ch.title, b.source_name, b.source_url,
         1 - (bc.embedding <=> query_embedding)
  FROM book_chunks bc
  JOIN books b ON b.id = bc.book_id
  LEFT JOIN book_chapters ch ON ch.id = bc.chapter_id
  WHERE b.deleted_at IS NULL AND b.is_published = true
    AND bc.embedding IS NOT NULL
    AND (filter_book_ids IS NULL OR bc.book_id = ANY(filter_book_ids))
    AND (filter_language IS NULL OR b.language = filter_language)
    AND 1 - (bc.embedding <=> query_embedding) > similarity_threshold
  ORDER BY bc.embedding <=> query_embedding
  LIMIT match_count;
$$;

DROP FUNCTION IF EXISTS public.search_book_chunks_text(text, integer, uuid[]);
CREATE OR REPLACE FUNCTION public.search_book_chunks_text(
  query_text text,
  match_count integer DEFAULT 8,
  filter_book_ids uuid[] DEFAULT NULL::uuid[],
  filter_language text DEFAULT NULL::text
)
RETURNS TABLE(id uuid, book_id uuid, book_title text, book_author text, chunk_index integer, content text, page_number integer, section_title text, chapter_title text, source_name text, source_url text, rank real)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT bc.id, bc.book_id, b.title, b.author, bc.chunk_index, bc.content, bc.page_number, bc.section_title,
         ch.title, b.source_name, b.source_url,
         ts_rank(bc.content_tsv, plainto_tsquery('simple', query_text))
  FROM book_chunks bc
  JOIN books b ON b.id = bc.book_id
  LEFT JOIN book_chapters ch ON ch.id = bc.chapter_id
  WHERE b.deleted_at IS NULL AND b.is_published = true
    AND (filter_book_ids IS NULL OR bc.book_id = ANY(filter_book_ids))
    AND (filter_language IS NULL OR b.language = filter_language)
    AND bc.content_tsv @@ plainto_tsquery('simple', query_text)
  ORDER BY ts_rank(bc.content_tsv, plainto_tsquery('simple', query_text)) DESC
  LIMIT match_count;
$$;
