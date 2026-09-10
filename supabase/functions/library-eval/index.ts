// Super-admin-only retrieval-quality eval harness for the library RAG
// pipeline. Given a set of {query, expected_book_id, expected_chunk_index}
// ground-truth pairs (queries phrased in Tajik or Russian, grounded in real
// book_chunks content), runs the exact same hybrid-retrieval path
// library-chat uses (RETRIEVAL_QUERY embedding + match_book_chunks +
// search_book_chunks_text + RRF fusion) and returns, per query, the ranked
// position of the expected chunk in each of: semantic-only, keyword-only,
// and fused results — from which Recall@k / MRR / Hit Rate are computed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getGeminiApiKey, callGeminiEmbed } from "../_shared/geminiClient.ts";
import { hybridRetrieve, type RetrievedChunk } from "../_shared/libraryRetrieval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GEMINI_API_KEY = getGeminiApiKey() ?? "";
const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMS = 768;

interface EvalQuery {
  query: string;
  language: "tg" | "ru";
  expected_book_id: string;
  expected_chunk_index: number;
}

function rankOf(list: RetrievedChunk[], bookId: string, chunkIndex: number): number {
  const idx = list.findIndex((c) => c.book_id === bookId && c.chunk_index === chunkIndex);
  return idx === -1 ? 0 : idx + 1; // 1-indexed rank, 0 = not found
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id).is("revoked_at", null);
    if (!(roles ?? []).some((r: any) => r.role === "super_admin")) return json({ error: "Forbidden" }, 403);

    const body = await req.json();
    const { queries } = body as { queries: EvalQuery[] };
    if (!Array.isArray(queries) || queries.length === 0) return json({ error: "queries[] required" }, 400);

    const results = [];
    for (const q of queries) {
      let embedding: number[] | null = null;
      if (GEMINI_API_KEY) {
        const emb = await callGeminiEmbed(GEMINI_API_KEY, EMBEDDING_MODEL, q.query, EMBEDDING_DIMS, "RETRIEVAL_QUERY");
        if (emb.ok && emb.embedding) embedding = emb.embedding;
      }
      const { semanticChunks, keywordChunks, chunks: fused, searchMode } = await hybridRetrieve({
        supaClient: userClient,
        question: q.query,
        embedding,
        candidateCount: 15,
        topN: 10,
        threshold: 0.3,
      });

      results.push({
        query: q.query,
        language: q.language,
        expected: `${q.expected_book_id}#${q.expected_chunk_index}`,
        search_mode: searchMode,
        rank_semantic: rankOf(semanticChunks, q.expected_book_id, q.expected_chunk_index),
        rank_keyword: rankOf(keywordChunks, q.expected_book_id, q.expected_chunk_index),
        rank_fused: rankOf(fused, q.expected_book_id, q.expected_chunk_index),
        semantic_pool_size: semanticChunks.length,
        keyword_pool_size: keywordChunks.length,
      });
    }

    return json({ results });
  } catch (e: any) {
    console.error("library-eval error:", e);
    return json({ error: e?.message ?? "Unknown error" }, 500);
  }
});
