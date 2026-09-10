// Shared hybrid-retrieval helper for the library RAG feature (library-chat,
// syllabus-generate, library-eval). Implements the "Rerank" step of the
// Query → Embedding → Vector + Keyword Search → Rerank → Context pipeline
// via Reciprocal Rank Fusion (RRF) — a well-established, deterministic
// fusion of the two independently-ranked candidate lists (vector cosine
// search + keyword tsvector search), instead of the old strict
// keyword-only-on-zero-semantic-results fallback. Both retrieval modes
// always run in parallel; the fused order is what gets shown to the LLM
// and cited to the user, so neither path is ever silently skipped when
// the other partially succeeds.

export interface RetrievedChunk {
  id: string;
  book_id: string;
  book_title: string;
  book_author: string | null;
  chunk_index: number;
  content: string;
  page_number: number | null;
  section_title: string | null;
  chapter_title: string | null;
  source_name: string | null;
  source_url: string | null;
  similarity?: number;
  rank?: number;
}

export function fuseRRF(
  semantic: RetrievedChunk[],
  keyword: RetrievedChunk[],
  k = 60,
  topN = 8,
): RetrievedChunk[] {
  const scores = new Map<string, { chunk: RetrievedChunk; score: number }>();
  semantic.forEach((c, idx) => {
    const e = scores.get(c.id) ?? { chunk: c, score: 0 };
    e.score += 1 / (k + idx + 1);
    scores.set(c.id, e);
  });
  keyword.forEach((c, idx) => {
    const e = scores.get(c.id) ?? { chunk: c, score: 0 };
    e.score += 1 / (k + idx + 1);
    scores.set(c.id, e);
  });
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map((e) => e.chunk);
}

export interface HybridRetrieveOpts {
  // deno-lint-ignore no-explicit-any
  supaClient: any;
  question: string;
  embedding: number[] | null;
  bookIds?: string[] | null;
  language?: string | null;
  candidateCount?: number;
  topN?: number;
  threshold?: number;
}

export interface HybridRetrieveResult {
  chunks: RetrievedChunk[];
  searchMode: "semantic" | "keyword" | "hybrid" | "none";
  semanticChunks: RetrievedChunk[];
  keywordChunks: RetrievedChunk[];
}

export async function hybridRetrieve(opts: HybridRetrieveOpts): Promise<HybridRetrieveResult> {
  const {
    supaClient, question, embedding, bookIds, language,
    candidateCount = 15, topN = 8, threshold = 0.3,
  } = opts;

  let semanticChunks: RetrievedChunk[] = [];
  let keywordChunks: RetrievedChunk[] = [];
  // deno-lint-ignore no-explicit-any
  const tasks: Promise<any>[] = [];

  if (embedding) {
    tasks.push(
      supaClient
        .rpc("match_book_chunks", {
          query_embedding: embedding as unknown as string,
          match_count: candidateCount,
          filter_book_ids: bookIds && bookIds.length > 0 ? bookIds : null,
          similarity_threshold: threshold,
          filter_language: language ?? null,
        })
        // deno-lint-ignore no-explicit-any
        .then((r: any) => {
          if (!r.error && r.data) semanticChunks = r.data;
          else if (r.error) console.warn("[libraryRetrieval] semantic search failed:", r.error.message);
        }),
    );
  }

  tasks.push(
    supaClient
      .rpc("search_book_chunks_text", {
        query_text: question,
        match_count: candidateCount,
        filter_book_ids: bookIds && bookIds.length > 0 ? bookIds : null,
        filter_language: language ?? null,
      })
      // deno-lint-ignore no-explicit-any
      .then((r: any) => {
        if (!r.error && r.data) keywordChunks = r.data;
        else if (r.error) console.warn("[libraryRetrieval] keyword search failed:", r.error.message);
      }),
  );

  await Promise.all(tasks);

  const chunks = fuseRRF(semanticChunks, keywordChunks, 60, topN);
  const searchMode: HybridRetrieveResult["searchMode"] =
    semanticChunks.length && keywordChunks.length ? "hybrid"
    : semanticChunks.length ? "semantic"
    : keywordChunks.length ? "keyword"
    : "none";

  return { chunks, searchMode, semanticChunks, keywordChunks };
}

// Strips any [n] citation marker whose n is out of range of the real
// retrieved-chunk list — the hard guarantee that the visible answer never
// references a source that wasn't actually retrieved (zero fake citations),
// independent of whatever the LLM was merely *instructed* to do.
export function sanitizeCitationMarkers(answer: string, maxIndex: number): string {
  return answer.replace(/\[(\d+)\]/g, (match, numStr) => {
    const n = parseInt(numStr, 10);
    return n >= 1 && n <= maxIndex ? match : "";
  });
}
