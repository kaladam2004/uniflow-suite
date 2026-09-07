ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS source_name text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS source_type text,
  ADD COLUMN IF NOT EXISTS license text,
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS grade_level text,
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS ocr_used boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS provenance jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.book_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  chapter_index integer NOT NULL,
  title text NOT NULL,
  start_page integer,
  end_page integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (book_id, chapter_index)
);
CREATE INDEX IF NOT EXISTS idx_book_chapters_book ON public.book_chapters(book_id);
GRANT SELECT ON public.book_chapters TO authenticated;
GRANT ALL ON public.book_chapters TO service_role;
ALTER TABLE public.book_chapters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bch_select ON public.book_chapters;
CREATE POLICY bch_select ON public.book_chapters FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_chapters.book_id AND b.deleted_at IS NULL
    AND (b.is_published = true OR public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'librarian'::app_role]))));
DROP POLICY IF EXISTS bch_modify ON public.book_chapters;
CREATE POLICY bch_modify ON public.book_chapters FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'librarian'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'librarian'::app_role]));

ALTER TABLE public.book_chunks ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES public.book_chapters(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_book_chunks_chapter ON public.book_chunks(chapter_id);

CREATE TABLE IF NOT EXISTS public.library_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  organization text,
  url text NOT NULL,
  country text NOT NULL DEFAULT 'TJ',
  access_type text NOT NULL DEFAULT 'catalog_only',
  languages text[] NOT NULL DEFAULT '{}',
  subjects text[] NOT NULL DEFAULT '{}',
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  books_imported integer NOT NULL DEFAULT 0,
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (url)
);
GRANT SELECT ON public.library_sources TO authenticated;
GRANT ALL ON public.library_sources TO service_role;
ALTER TABLE public.library_sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ls_select ON public.library_sources;
CREATE POLICY ls_select ON public.library_sources FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS ls_modify ON public.library_sources;
CREATE POLICY ls_modify ON public.library_sources FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'librarian'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'librarian'::app_role]));

DROP FUNCTION IF EXISTS public.match_book_chunks(vector, integer, uuid[], double precision);
CREATE OR REPLACE FUNCTION public.match_book_chunks(query_embedding vector, match_count integer DEFAULT 8, filter_book_ids uuid[] DEFAULT NULL::uuid[], similarity_threshold double precision DEFAULT 0.3)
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
    AND 1 - (bc.embedding <=> query_embedding) > similarity_threshold
  ORDER BY bc.embedding <=> query_embedding
  LIMIT match_count;
$$;

DROP FUNCTION IF EXISTS public.search_book_chunks_text(text, integer, uuid[]);
CREATE OR REPLACE FUNCTION public.search_book_chunks_text(query_text text, match_count integer DEFAULT 8, filter_book_ids uuid[] DEFAULT NULL::uuid[])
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
    AND bc.content_tsv @@ plainto_tsquery('simple', query_text)
  ORDER BY ts_rank(bc.content_tsv, plainto_tsquery('simple', query_text)) DESC
  LIMIT match_count;
$$;

INSERT INTO public.library_sources (name, organization, url, access_type, languages, subjects, notes) VALUES
 ('Китобхонаи миллии Тоҷикистон', 'Китобхонаи миллии Тоҷикистон', 'https://nlt.tj', 'registration_required', ARRAY['tg','ru'], ARRAY['general'], 'Каталоги миллӣ; барои хондан бақайдгирӣ лозим аст'),
 ('Маърифат — китобхонаи электронӣ', 'Вазорати маориф ва илми ҶТ', 'https://marifat.tj', 'registration_required', ARRAY['tg'], ARRAY['school'], 'Китобҳои дарсии мактабӣ; дастрасӣ бо бақайдгирӣ'),
 ('Вазорати маориф ва илми ҶТ', 'Вазорати маориф ва илми ҶТ', 'https://maorif.tj', 'catalog_only', ARRAY['tg'], ARRAY['general'], 'Саҳифаи расмӣ ва пайвандҳо ба захираҳо'),
 ('Китобхонаи илмии электронии ДТТ', 'Донишгоҳи технологии Тоҷикистон', 'https://tut.tj/kitobhonai-ilmiz-elektroniz/', 'catalog_only', ARRAY['tg','ru'], ARRAY['technical'], 'Каталоги китобхонаи донишгоҳ'),
 ('Китобхонаи ДДБ', 'Донишгоҳи давлатии Бохтар', 'http://lib.dsu.tj', 'catalog_only', ARRAY['tg','ru'], ARRAY['general'], 'Каталоги электронии донишгоҳ'),
 ('Китобдӯст', 'Китобдӯст', 'https://kitobdust.tj', 'catalog_only', ARRAY['tg'], ARRAY['general'], 'Захираи китобҳои тоҷикӣ'),
 ('UZEDU Online — китобҳои дарсӣ бо забони тоҷикӣ', 'Вазорати маорифи халқӣ', 'https://uzedu.online', 'open_pdf', ARRAY['tg'], ARRAY['math','physics','informatics','chemistry','biology'], 'PDF-ҳои кушода бо забони тоҷикӣ — манбаи асосии воридот')
ON CONFLICT (url) DO NOTHING;