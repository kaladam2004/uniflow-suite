// Super-admin-only maintenance endpoint: embeds any book_chunks rows whose
// `embedding` is still NULL (chunks inserted while the embedding API was
// unavailable, or before this pipeline existed). Processes a bounded batch
// per call — call repeatedly until `remaining` hits 0. Uses
// taskType=RETRIEVAL_DOCUMENT, matching library-ingest's fixed path.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getGeminiApiKey, callGeminiEmbed } from "../_shared/geminiClient.ts";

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
const MAX_CHUNK_CHARS = 6000;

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

    if (!GEMINI_API_KEY) return json({ error: "Gemini API key not configured" }, 500);

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body?.limit) || 150, 1), 300);

    const { data: rows, error: selErr } = await admin
      .from("book_chunks")
      .select("id, content")
      .is("embedding", null)
      .order("created_at", { ascending: true })
      .limit(limit);
    if (selErr) return json({ error: selErr.message }, 500);

    let embedded = 0;
    let failed = 0;
    for (const row of rows ?? []) {
      const text = (row.content as string).slice(0, MAX_CHUNK_CHARS);
      const result = await callGeminiEmbed(GEMINI_API_KEY, EMBEDDING_MODEL, text, EMBEDDING_DIMS, "RETRIEVAL_DOCUMENT");
      if (!result.ok || !result.embedding) {
        failed++;
        continue;
      }
      const { error: updErr } = await admin
        .from("book_chunks")
        .update({ embedding: JSON.stringify(result.embedding) })
        .eq("id", row.id);
      if (updErr) failed++;
      else embedded++;
    }

    const { count: remaining } = await admin
      .from("book_chunks")
      .select("id", { count: "exact", head: true })
      .is("embedding", null);

    return json({ processed: (rows ?? []).length, embedded, failed, remaining: remaining ?? null });
  } catch (e: any) {
    console.error("library-backfill-embeddings error:", e);
    return json({ error: e?.message ?? "Unknown error" }, 500);
  }
});
