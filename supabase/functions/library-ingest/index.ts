// Library ingest: parse PDF/DOCX, chunk text, store in book_chunks
// Triggered after a book file is uploaded to the book-files bucket
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getGeminiApiKey, callGeminiEmbed } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_API_KEY = getGeminiApiKey() ?? "";
// Matches library-chat's real, working model/dims exactly — the old
// "google/gemini-embedding-001" via ai.gateway.lovable.dev was the Lovable
// Gateway's own model-naming convention and that gateway is defunct; direct
// Gemini API calls (generativelanguage.googleapis.com) want the bare model
// name "gemini-embedding-001".
const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMS = 768;
// Single source of truth for both the stored `content` length and the text
// sent to the embedding API — previously these were two different literals
// (8000 vs 6000), so any chunk between them had its tail silently excluded
// from the embedding while still being shown/cited in full. The hard chunk
// cap below (HARD_MAX_CHUNK_CHARS) keeps real chunks far under this anyway.
const MAX_CHUNK_CHARS = 6000;

// callGeminiEmbed embeds one text at a time (no batch endpoint on the direct
// Gemini API, unlike the old Lovable Gateway) — loop sequentially. A failed
// individual embed degrades to `null` for just that chunk (chunk still gets
// inserted, keyword-search-only) rather than failing the whole ingest.
// taskType=RETRIEVAL_DOCUMENT — this is the indexed-content side of
// Gemini's asymmetric retrieval embedding pair (library-chat's query side
// uses RETRIEVAL_QUERY); using the matching pair is what the retrieval
// embedding space is actually designed and tuned for.
async function embedBatch(texts: string[]): Promise<(number[] | null)[]> {
  if (!GEMINI_API_KEY || texts.length === 0) return texts.map(() => null);
  const out: (number[] | null)[] = [];
  for (const text of texts) {
    const result = await callGeminiEmbed(GEMINI_API_KEY, EMBEDDING_MODEL, text, EMBEDDING_DIMS, "RETRIEVAL_DOCUMENT");
    if (!result.ok || !result.embedding) {
      console.warn(`[library-ingest] embed failed: ${result.status ?? ""} ${result.errorText ?? ""}`.slice(0, 200));
      out.push(null);
    } else {
      out.push(result.embedding);
    }
  }
  return out;
}

// Simple chunker: split by ~800 chars, prefer paragraph boundaries. A single
// paragraph with no blank lines (common in OCR'd/unformatted source text)
// used to be appended whole with no upper bound, producing occasional
// multi-thousand-char chunks that diluted their own embedding and got
// truncated inconsistently downstream — HARD_MAX_CHUNK_CHARS below closes
// that gap by hard-splitting (with overlap) anything that still exceeds it
// after the normal paragraph-based pass.
const HARD_MAX_CHUNK_CHARS = 1600;

function chunkText(text: string, target = 800, overlap = 100): { content: string; index: number }[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split(/\n\n+/);
  const chunks: string[] = [];
  let current = "";
  for (const p of paragraphs) {
    if ((current + "\n\n" + p).length > target && current.length > 0) {
      chunks.push(current.trim());
      // overlap: take tail of previous as start
      const tail = current.slice(-overlap);
      current = tail + "\n\n" + p;
    } else {
      current = current ? current + "\n\n" + p : p;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  const capped: string[] = [];
  for (const c of chunks) {
    if (c.length <= HARD_MAX_CHUNK_CHARS) {
      capped.push(c);
      continue;
    }
    let start = 0;
    while (start < c.length) {
      const end = Math.min(start + HARD_MAX_CHUNK_CHARS, c.length);
      capped.push(c.slice(start, end));
      if (end >= c.length) break;
      start = end - overlap;
    }
  }
  return capped.map((c, i) => ({ content: c, index: i }));
}

// Extract text from PDF using pdfjs (server-friendly)
async function extractPdf(bytes: Uint8Array): Promise<string> {
  // pdfjs-serverless@0.5.0 does not export getDocument directly — it exports
  // resolvePDFJS(), which returns the actual pdf.js namespace object
  // (getDocument, PDFWorker, etc.). Confirmed live: `import(...).getDocument`
  // is undefined and throws "pdfjs.getDocument is not a function" on every
  // real PDF, so no ingestion via storage_path has ever actually succeeded
  // through this path (books with real chunks were ingested some other way).
  const { resolvePDFJS } = await import("https://esm.sh/pdfjs-serverless@0.5.0");
  const pdfjs = await resolvePDFJS();
  const doc = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
  let out = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((it: any) => it.str).join(" ");
    out += `\n\n[PAGE ${i}]\n${pageText}`;
  }
  return out;
}

// Extract text from DOCX (zip + xml parsing — minimal)
async function extractDocx(bytes: Uint8Array): Promise<string> {
  const { unzipSync, strFromU8 } = await import("https://esm.sh/fflate@0.8.2");
  const files = unzipSync(bytes);
  const xml = files["word/document.xml"];
  if (!xml) return "";
  const text = strFromU8(xml);
  // Strip tags, keep paragraph breaks
  const withBreaks = text
    .replace(/<\/w:p>/g, "\n\n")
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<[^>]+>/g, "");
  return withBreaks
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const userId = userData.user.id;
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Check librarian role
    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .is("revoked_at", null);
    const allowed = (roles ?? []).some((r: any) => r.role === "librarian" || r.role === "super_admin");
    if (!allowed) return json({ error: "Forbidden" }, 403);

    const body = await req.json();
    const { book_id, storage_path, raw_text } = body as {
      book_id: string;
      storage_path?: string;
      raw_text?: string;
    };
    if (!book_id) return json({ error: "book_id required" }, 400);

    // Create job
    const { data: job, error: jobErr } = await admin
      .from("book_ingestion_jobs")
      .insert({ book_id, status: "processing", started_at: new Date().toISOString(), created_by: userId })
      .select()
      .single();
    if (jobErr) return json({ error: jobErr.message }, 500);

    const t0 = Date.now();
    async function failJob(error: string, extra: Record<string, unknown> = {}) {
      await admin.from("book_ingestion_jobs").update({ status: "failed", error, ...extra }).eq("id", job.id);
      await logAiOperation(admin, {
        userId, actorEmail: userData.user.email, operation: "library_ingest",
        entityType: "books", entityId: book_id, status: "failed", errorMsg: error, durationMs: Date.now() - t0,
      });
    }

    let text = raw_text ?? "";

    if (!text && storage_path) {
      const { data: file, error: dlErr } = await admin.storage.from("book-files").download(storage_path);
      if (dlErr || !file) {
        await failJob(dlErr?.message ?? "download failed");
        return json({ error: dlErr?.message ?? "download failed" }, 500);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const lower = storage_path.toLowerCase();
      try {
        if (lower.endsWith(".pdf")) text = await extractPdf(bytes);
        else if (lower.endsWith(".docx")) text = await extractDocx(bytes);
        else {
          await failJob("unsupported format");
          return json({ error: "Only PDF and DOCX supported" }, 400);
        }
      } catch (e: any) {
        await failJob(e.message);
        return json({ error: `Parse error: ${e.message}` }, 500);
      }
    }

    if (!text || text.length < 50) {
      await failJob("no text extracted");
      return json({ error: "No text extracted from book" }, 400);
    }

    // Delete old chunks
    await admin.from("book_chunks").delete().eq("book_id", book_id);

    // Chunk
    const chunks = chunkText(text);
    if (chunks.length === 0) {
      await failJob("no chunks");
      return json({ error: "No chunks created" }, 400);
    }

    // Detect page from [PAGE N] markers
    const rows = chunks.map((c) => {
      const pageMatch = c.content.match(/\[PAGE (\d+)\]/);
      return {
        book_id,
        chunk_index: c.index,
        content: c.content.replace(/\[PAGE \d+\]\s*/g, "").slice(0, MAX_CHUNK_CHARS),
        page_number: pageMatch ? parseInt(pageMatch[1]) : null,
        token_count: Math.round(c.content.length / 4),
      };
    });

    // Insert in batches of 100, with embeddings (batch size 32 for embedding API)
    let inserted = 0;
    let embedded = 0;
    const EMBED_BATCH = 32;

    // Pre-compute embeddings in batches
    const embeddings: (number[] | null)[] = new Array(rows.length).fill(null);
    for (let i = 0; i < rows.length; i += EMBED_BATCH) {
      const slice = rows.slice(i, i + EMBED_BATCH);
      const inputs = slice.map((r) => r.content.slice(0, MAX_CHUNK_CHARS));
      const vecs = await embedBatch(inputs);
      for (let k = 0; k < vecs.length; k++) {
        embeddings[i + k] = vecs[k];
        if (vecs[k]) embedded++;
      }
    }

    for (let i = 0; i < rows.length; i += 100) {
      const batch = rows.slice(i, i + 100).map((r, k) => {
        const emb = embeddings[i + k];
        return emb ? { ...r, embedding: JSON.stringify(emb) } : r;
      });
      const { error: insErr } = await admin.from("book_chunks").insert(batch);
      if (insErr) {
        await failJob(insErr.message, { chunks_processed: inserted });
        return json({ error: insErr.message }, 500);
      }
      inserted += batch.length;
    }
    console.log(`[library-ingest] book ${book_id}: ${inserted} chunks, ${embedded} with embeddings`);
    await logAiOperation(admin, {
      userId, actorEmail: userData.user.email, operation: "library_ingest",
      entityType: "books", entityId: book_id, model: EMBEDDING_MODEL,
      status: "success", durationMs: Date.now() - t0,
    });

    await admin.from("books").update({
      full_text: text.slice(0, 500000),
      ingestion_status: "completed",
      parsed_at: new Date().toISOString(),
      chunks_count: rows.length,
    }).eq("id", book_id);

    await admin.from("book_ingestion_jobs").update({
      status: "completed",
      chunks_total: rows.length,
      chunks_processed: rows.length,
      completed_at: new Date().toISOString(),
    }).eq("id", job.id);

    return json({ ok: true, chunks: rows.length, embedded, job_id: job.id });
  } catch (e: any) {
    console.error("library-ingest error:", e);
    return json({ error: e?.message ?? "Unknown error" }, 500);
  }
});
