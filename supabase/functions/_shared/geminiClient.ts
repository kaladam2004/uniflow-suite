// Direct Google Generative Language API client (bypasses Lovable AI Gateway
// entirely). Reads the key under either the exact case shown in the
// Supabase Secrets dashboard ("Gemini_API_Key") or the all-caps convention
// every other provider in this codebase uses ("GEMINI_API_KEY") — Deno env
// vars are case-sensitive, and the project's actual secret is saved as
// "Gemini_API_Key", not "GEMINI_API_KEY", so a single-name lookup would
// silently never find it.
export function getGeminiApiKey(): string | undefined {
  return (
    Deno.env.get("Gemini_API_Key") ??
    Deno.env.get("GEMINI_API_KEY") ??
    Deno.env.get("GOOGLE_API_KEY")
  );
}

interface ChatMessage {
  role: string;
  content: string;
}

interface GeminiChatResult {
  ok: boolean;
  text: string;
  tokensUsed?: number;
  status?: number;
  errorText?: string;
}

/**
 * Calls Gemini's generateContent endpoint with OpenAI-style messages,
 * translating to Gemini's contents/parts shape and back. System messages
 * are merged into Gemini's systemInstruction field (Gemini has no
 * "system" role in `contents`).
 */
export async function callGeminiChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  opts: { temperature?: number; maxOutputTokens?: number; jsonMode?: boolean } = {},
): Promise<GeminiChatResult> {
  const systemParts = messages.filter((m) => m.role === "system").map((m) => m.content);
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const body: Record<string, unknown> = { contents };
  if (systemParts.length > 0) {
    body.systemInstruction = { parts: [{ text: systemParts.join("\n\n") }] };
  }
  body.generationConfig = {
    temperature: opts.temperature ?? 0.3,
    maxOutputTokens: opts.maxOutputTokens ?? 2048,
    ...(opts.jsonMode ? { responseMimeType: "application/json" } : {}),
  };

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    );
    if (!res.ok) {
      const errorText = await res.text();
      return { ok: false, text: "", status: res.status, errorText };
    }
    const j = await res.json();
    const text = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    const tokensUsed = j.usageMetadata?.totalTokenCount;
    return { ok: true, text, tokensUsed };
  } catch (e) {
    return { ok: false, text: "", errorText: e instanceof Error ? e.message : String(e) };
  }
}

interface GeminiEmbedResult {
  ok: boolean;
  embedding: number[] | null;
  status?: number;
  errorText?: string;
}

/**
 * Gemini's native embedContent endpoint — a different request/response
 * shape than the OpenAI-style /v1/embeddings Lovable's gateway wraps
 * (request: {content:{parts:[...]}}, response: {embedding:{values:[...]}}).
 * `outputDimensionality` MUST match whatever dimension the already-stored
 * book_chunks.embedding vectors use (768) — pgvector similarity search
 * breaks if a query embedding has a different dimension than the stored
 * document embeddings it's compared against.
 *
 * `taskType` selects Gemini's asymmetric retrieval embedding space —
 * RETRIEVAL_DOCUMENT for indexed content, RETRIEVAL_QUERY for search
 * queries. Omitting it (previously always the case here) makes the API
 * fall back to a generic/symmetric embedding, which measurably degrades
 * top-k retrieval relevance for exactly this store-then-search RAG shape.
 */
export async function callGeminiEmbed(
  apiKey: string,
  model: string,
  text: string,
  outputDimensionality: number,
  taskType?: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
): Promise<GeminiEmbedResult> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          outputDimensionality,
          ...(taskType ? { taskType } : {}),
        }),
      },
    );
    if (!res.ok) {
      const errorText = await res.text();
      return { ok: false, embedding: null, status: res.status, errorText };
    }
    const j = await res.json();
    const embedding: number[] | null = j.embedding?.values ?? null;
    return { ok: true, embedding };
  } catch (e) {
    return { ok: false, embedding: null, errorText: e instanceof Error ? e.message : String(e) };
  }
}
