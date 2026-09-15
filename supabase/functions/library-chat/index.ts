// Library RAG chat — answers ONLY from selected books with citations
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { checkAiRateLimit } from "../_shared/aiGovernance.ts";
import { getConfiguredModel, isProviderDisabled } from "../_shared/aiConfig.ts";
import { cacheKeyFor, getCachedResponse, setCachedResponse } from "../_shared/aiCache.ts";
import { getGeminiApiKey, callGeminiChat, callGeminiEmbed } from "../_shared/geminiClient.ts";
import { hybridRetrieve, sanitizeCitationMarkers } from "../_shared/libraryRetrieval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// The project's GROQ secret is saved under "librari" (not the "GROQ_API_KEY"
// convention every other provider uses in this codebase) — check both names,
// same reasoning as getGeminiApiKey()'s multi-name lookup.
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("librari") ?? "";
const GEMINI_API_KEY = getGeminiApiKey() ?? "";
const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMS = 768;
// ai_logs/ai_response_cache/ai_role_access are RLS-gated to super_admin —
// every caller (any authenticated reader) needs a service-role client just
// to log its own usage, cache its own embeddings, and check its own limit.
const admin = createClient(SUPABASE_URL, SERVICE_KEY);

async function embedQuery(text: string): Promise<number[] | null> {
  if (!GEMINI_API_KEY) return null;
  const cacheKey = await cacheKeyFor("library-chat-embedding", text);
  const cached = await getCachedResponse(admin, cacheKey);
  if (cached) return cached as number[];
  const result = await callGeminiEmbed(GEMINI_API_KEY, EMBEDDING_MODEL, text, EMBEDDING_DIMS, "RETRIEVAL_QUERY");
  if (!result.ok || !result.embedding) {
    console.warn("[library-chat] embed query failed:", result.status, result.errorText);
    return null;
  }
  await setCachedResponse(admin, cacheKey, "library-chat-embedding", text, result.embedding);
  return result.embedding;
}

interface Citation {
  book_id: string;
  book_title: string;
  book_author: string | null;
  chapter_title: string | null;
  page_number: number | null;
  chunk_index: number;
  source_name: string | null;
  source_url: string | null;
  file_url: string | null;
  excerpt: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const t0 = Date.now();
    const { data: roleRow } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id).is("revoked_at", null).limit(1).maybeSingle();
    const rateCheck = await checkAiRateLimit(admin, userData.user.id, roleRow?.role ?? "default");
    if (!rateCheck.allowed) {
      await logAiOperation(admin, { userId: userData.user.id, actorEmail: userData.user.email, operation: "library_chat", status: "failed", errorMsg: "rate_limited", durationMs: Date.now() - t0 });
      return json({ error: rateCheck.reason }, 429);
    }

    const body = await req.json();
    const { question, book_ids, history, filter_language } = body as {
      question: string;
      book_ids?: string[];
      history?: { role: "user" | "assistant"; content: string }[];
      filter_language?: string;
    };

    if (!question?.trim()) return json({ error: "question required" }, 400);

    // 1. Hybrid retrieval — vector (pgvector cosine) AND keyword (tsvector)
    //    search always run together, then fused by Reciprocal Rank Fusion
    //    (the pipeline's "Rerank" step) instead of the old strict
    //    keyword-only-on-zero-semantic-hits fallback, so a query that gets
    //    a couple of weak vector matches still benefits from exact keyword
    //    hits the vector search missed, and vice versa.
    const qEmbedding = await embedQuery(question);
    const { chunks, searchMode } = await hybridRetrieve({
      supaClient: userClient,
      question,
      embedding: qEmbedding,
      bookIds: book_ids && book_ids.length > 0 ? book_ids : null,
      language: filter_language ?? null,
      candidateCount: 15,
      topN: 8,
      threshold: 0.3,
    });

    if (!chunks || chunks.length === 0) {
      return json({
        answer: "Дар китобҳои интихобшуда ҷавоб ёфт нашуд. Лутфан саволро бо калимаҳои дигар бипурсед ё китобҳои бештар интихоб кунед.",
        citations: [],
        search_mode: searchMode,
      });
    }
    console.log(`[library-chat] search_mode=${searchMode} chunks=${chunks.length}`);

    // 2. Build context (Book → Chapter → Page → Source)
    const bookIds = [...new Set(chunks.map((c: any) => c.book_id))];
    const { data: bookMeta } = await admin.from("books").select("id, file_url, source_name, source_url").in("id", bookIds);
    const metaById = new Map((bookMeta ?? []).map((b: any) => [b.id, b]));

    const context = chunks
      .map(
        (c: any, i: number) =>
          `[${i + 1}] КИТОБ: "${c.book_title}"${c.book_author ? ` (${c.book_author})` : ""}` +
          `${c.chapter_title ? ` → ${c.chapter_title}` : ""}${c.section_title ? ` → ${c.section_title}` : ""}` +
          `${c.page_number ? ` → саҳ. ${c.page_number}` : ""}` +
          `${c.source_name ?? metaById.get(c.book_id)?.source_name ? ` → манбаъ: ${c.source_name ?? metaById.get(c.book_id)?.source_name}` : ""}\n${c.content}`,
      )
      .join("\n\n---\n\n");

    const citations: Citation[] = chunks.map((c: any) => ({
      book_id: c.book_id,
      book_title: c.book_title,
      book_author: c.book_author,
      chapter_title: c.chapter_title ?? c.section_title ?? null,
      page_number: c.page_number,
      chunk_index: c.chunk_index,
      source_name: c.source_name ?? metaById.get(c.book_id)?.source_name ?? null,
      source_url: c.source_url ?? metaById.get(c.book_id)?.source_url ?? null,
      file_url: metaById.get(c.book_id)?.file_url ?? null,
      excerpt: c.content.slice(0, 200),
    }));

    const systemPrompt = `Ту як AI ёрдамчии китобхонаи донишгоҳии SMART UMS ҳастӣ. ҚОИДАҲОИ ҚАТЪӢ:
1. Ҷавобро ТАНҲО аз қисмҳои китоби зер сохтан мумкин аст. Ҳеҷ маълумоти беруна илова накун.
2. Дар охири ҳар ҷумла рақами манбаъро дар қавс гузор: [1], [2] ва ғайра.
3. Агар ҷавоб дар матн набошад — рости бигӯ: "Ин маълумот дар китобҳои интихобшуда нест."
4. Бо ҳамон забоне ҷавоб бидеҳ, ки савол дода шуд (тоҷикӣ, русӣ, англисӣ).
5. Кӯтоҳ ва дақиқ ҷавоб бидеҳ.
6. Дар охири ҷавоб рӯйхати иқтибосҳоро бо шакли «Китоб → Боб → Саҳифа → Манбаъ» биёр.
7. Ҳеҷ гоҳ нагӯй, ки кадом модел, провайдер ё ширкат туро сохтааст — ту танҳо AI-и дохилии Smart UMS ҳастӣ.
8. Ҳар формулаи математикиро ҳатман бо LaTeX нависон: формулаи дохили сатр байни як ҷуфт $ (масалан $x^2 + y^2 = z^2$), формулаи алоҳидаи калон байни $$ ... $$. Ҳеҷ гоҳ формуларо бо матни оддӣ ё бо аломатҳои unicode (масалан ², √, ≈) нанавис — фақат синтаксиси LaTeX.

ҚИСМҲОИ КИТОБ:
${context}`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(history ?? []).slice(-6),
      { role: "user", content: question },
    ];

    // 3. Gemini direct — primary provider (no Lovable Gateway in the path).
    //    GROQ is the fallback if Gemini doesn't answer.
    let answer = "";
    let usedModel = "";
    let tokensUsed: number | undefined;
    if (GEMINI_API_KEY && !(await isProviderDisabled(admin, "gemini"))) {
      const geminiModel = await getConfiguredModel(admin, "gemini", "gemini-3.7-flash");
      const result = await callGeminiChat(GEMINI_API_KEY, geminiModel, messages, { temperature: 0.2, maxOutputTokens: 1024 });
      if (result.ok) {
        answer = result.text;
        tokensUsed = result.tokensUsed;
        usedModel = geminiModel;
      } else {
        console.warn("Gemini failed:", result.status, result.errorText);
      }
    }

    if (!answer && !(await isProviderDisabled(admin, "groq"))) {
      try {
        const groqModel = await getConfiguredModel(admin, "groq", "openai/gpt-oss-120b");
        const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: groqModel,
            messages,
            temperature: 0.2,
            max_tokens: 1024,
          }),
        });
        if (groqRes.ok) {
          const j = await groqRes.json();
          answer = j.choices?.[0]?.message?.content ?? "";
          tokensUsed = j.usage?.total_tokens;
          usedModel = groqModel;
        } else {
          console.warn("GROQ failed:", groqRes.status, await groqRes.text());
        }
      } catch (e) {
        console.warn("GROQ error:", e);
      }
    }

    if (!answer) {
      await logAiOperation(admin, { userId: userData.user.id, actorEmail: userData.user.email, operation: "library_chat", status: "failed", errorMsg: "no_provider_reply", durationMs: Date.now() - t0 });
      return json({ error: "AI сервис дастрас нест. Дубора кӯшиш кунед." }, 502);
    }

    // Hard guarantee against fake citations: strip any [n] marker the model
    // emitted whose n doesn't correspond to a real retrieved chunk, instead
    // of relying only on the system-prompt instruction to number correctly.
    answer = sanitizeCitationMarkers(answer, citations.length);

    await logAiOperation(admin, {
      userId: userData.user.id, actorEmail: userData.user.email, operation: "library_chat",
      model: usedModel, tokensUsed, status: "success", durationMs: Date.now() - t0,
    });

    return json({ answer, citations, search_mode: searchMode });
  } catch (e: any) {
    console.error("library-chat error:", e);
    return json({ error: e?.message ?? "Unknown error" }, 500);
  }
});
