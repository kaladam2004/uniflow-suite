// Library RAG chat — answers ONLY from selected books with citations
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { checkAiRateLimit } from "../_shared/aiGovernance.ts";
import { getConfiguredModel, isProviderDisabled } from "../_shared/aiConfig.ts";
import { cacheKeyFor, getCachedResponse, setCachedResponse } from "../_shared/aiCache.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";
const EMBEDDING_MODEL = "google/gemini-embedding-001";
const EMBEDDING_DIMS = 768;
// ai_logs/ai_response_cache/ai_role_access are RLS-gated to super_admin —
// every caller (any authenticated reader) needs a service-role client just
// to log its own usage, cache its own embeddings, and check its own limit.
const admin = createClient(SUPABASE_URL, SERVICE_KEY);

async function embedQuery(text: string): Promise<number[] | null> {
  if (!LOVABLE_API_KEY) return null;
  const cacheKey = await cacheKeyFor("library-chat-embedding", text);
  const cached = await getCachedResponse(admin, cacheKey);
  if (cached) return cached as number[];
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: text, dimensions: EMBEDDING_DIMS }),
    });
    if (!res.ok) {
      console.warn(`[library-chat] embed query ${res.status}:`, (await res.text()).slice(0, 200));
      return null;
    }
    const j = await res.json();
    const embedding = j.data?.[0]?.embedding ?? null;
    if (embedding) await setCachedResponse(admin, cacheKey, "library-chat-embedding", text, embedding);
    return embedding;
  } catch (e) {
    console.warn("[library-chat] embed query error:", e);
    return null;
  }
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
    const { question, book_ids, history } = body as {
      question: string;
      book_ids?: string[];
      history?: { role: "user" | "assistant"; content: string }[];
    };

    if (!question?.trim()) return json({ error: "question required" }, 400);

    // 1. Try semantic search first (pgvector), fallback to keyword tsvector
    let chunks: any[] | null = null;
    let searchMode: "semantic" | "keyword" = "keyword";

    const qEmbedding = await embedQuery(question);
    if (qEmbedding) {
      const { data: semChunks, error: semErr } = await userClient.rpc("match_book_chunks", {
        query_embedding: qEmbedding as unknown as string,
        match_count: 8,
        filter_book_ids: book_ids && book_ids.length > 0 ? book_ids : null,
        similarity_threshold: 0.3,
      });
      if (!semErr && semChunks && semChunks.length > 0) {
        chunks = semChunks;
        searchMode = "semantic";
      } else if (semErr) {
        console.warn("[library-chat] semantic search failed, falling back:", semErr.message);
      }
    }

    if (!chunks || chunks.length === 0) {
      const { data: kwChunks, error: kwErr } = await userClient.rpc("search_book_chunks_text", {
        query_text: question,
        match_count: 8,
        filter_book_ids: book_ids && book_ids.length > 0 ? book_ids : null,
      });
      if (kwErr) return json({ error: kwErr.message }, 500);
      chunks = kwChunks ?? [];
    }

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

ҚИСМҲОИ КИТОБ:
${context}`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(history ?? []).slice(-6),
      { role: "user", content: question },
    ];

    // 3. Call GROQ first (fast/free), fallback to Lovable AI
    let answer = "";
    let usedModel = "";
    let tokensUsed: number | undefined;
    if (!(await isProviderDisabled(admin, "groq"))) {
      try {
        const groqModel = await getConfiguredModel(admin, "groq", "llama-3.3-70b-versatile");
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

    if (!answer && !(await isProviderDisabled(admin, "lovable"))) {
      const lovableModel = await getConfiguredModel(admin, "lovable", "google/gemini-2.5-flash");
      const lovRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: lovableModel,
          messages,
        }),
      });
      if (!lovRes.ok) {
        await logAiOperation(admin, { userId: userData.user.id, actorEmail: userData.user.email, operation: "library_chat", model: lovableModel, status: "failed", errorMsg: `provider_${lovRes.status}`, durationMs: Date.now() - t0 });
        if (lovRes.status === 429) return json({ error: "Rate limit exceeded" }, 429);
        if (lovRes.status === 402) return json({ error: "AI credits required" }, 402);
        return json({ error: "AI gateway error" }, 500);
      }
      const j = await lovRes.json();
      answer = j.choices?.[0]?.message?.content ?? "";
      tokensUsed = j.usage?.total_tokens;
      usedModel = lovableModel;
    }

    if (!answer) {
      await logAiOperation(admin, { userId: userData.user.id, actorEmail: userData.user.email, operation: "library_chat", status: "failed", errorMsg: "no_provider_reply", durationMs: Date.now() - t0 });
      return json({ error: "AI сервис дастрас нест. Дубора кӯшиш кунед." }, 502);
    }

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
