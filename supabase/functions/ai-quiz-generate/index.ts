// AI Quiz Generator — PDF → text → Gemini → quiz_set_questions
// Inputs: { quiz_set_id: string }
// The quiz_set must already exist in 'draft' status with pdf_path set.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
// @ts-ignore
import { extractText, getDocumentProxy } from "https://esm.sh/unpdf@0.12.1";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GEMINI_MODEL = "gemini-2.0-flash";

interface GenerateBody {
  quiz_set_id: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return json(null, 200);
  }

  const SUPABASE_URL     = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_ANON    = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  // Read keys early but check AFTER we can call markFailed
  const GEMINI_API_KEY   = Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "";
  const LOVABLE_API_KEY  = Deno.env.get("LOVABLE_API_KEY") ?? "";

  // Service client — bypasses RLS for storage and status updates
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE);
  const t0 = Date.now();
  let currentUserId: string | undefined;
  let currentUserEmail: string | undefined;

  async function markFailedAndLog(quizId: string, meta: Record<string, unknown>) {
    await markFailed(adminClient, quizId, meta);
    await logAiOperation(adminClient, {
      userId: currentUserId, actorEmail: currentUserEmail, operation: "ai_quiz_generate",
      entityType: "quiz_sets", entityId: quizId, status: "failed",
      errorMsg: String(meta.error ?? "unknown"), durationMs: Date.now() - t0,
    });
  }

  try {
    // ── Auth ────────────────────────────────────────────────────
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user?.id) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = userData.user.id;
    currentUserId = userId;
    currentUserEmail = userData.user.email;

    // ── Parse body ───────────────────────────────────────────────
    let body: GenerateBody;
    try {
      body = (await req.json()) as GenerateBody;
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }
    if (!body?.quiz_set_id) {
      return json({ error: "quiz_set_id is required" }, 400);
    }

    // ── Role check: only teachers / test_center / super_admin can generate ──
    const { data: roleRows } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .is("revoked_at", null);
    const allowedRoles = new Set(["teacher", "test_center", "super_admin", "head_of_department", "academic_council"]);
    const hasPerm = (roleRows ?? []).some((r: any) => allowedRoles.has(r.role));
    if (!hasPerm) {
      return json({ error: "Шумо барои тавлиди тест ҳуқуқ надоред." }, 403);
    }

    // ── Fetch quiz set ───────────────────────────────────────────
    const { data: quizSet, error: qsErr } = await adminClient
      .from("quiz_sets")
      .select("*")
      .eq("id", body.quiz_set_id)
      .maybeSingle();

    if (qsErr || !quizSet) {
      return json({ error: "Quiz set not found" }, 404);
    }
    if (quizSet.created_by !== userId) {
      return json({ error: "Only the creator can generate questions" }, 403);
    }
    if (!quizSet.pdf_path) {
      return json({ error: "Quiz set has no PDF attached" }, 400);
    }

    // ── Mark as generating FIRST (so markFailed can be called on any error below) ──
    await adminClient
      .from("quiz_sets")
      .update({ status: "generating" })
      .eq("id", quizSet.id);

    // ── AI provider check (Lovable AI is auto-provisioned, Gemini is fallback) ──
    if (!LOVABLE_API_KEY && !GEMINI_API_KEY) {
      console.error("No AI provider configured (LOVABLE_API_KEY or GEMINI_API_KEY)");
      await markFailedAndLog(quizSet.id, { error: "ai_provider_missing" });
      return json(
        { error: "AI хидмат танзим нашудааст. Бо администратор тамос гиред." },
        500
      );
    }

    // ── 1. Download PDF ─────────────────────────────────────────
    const { data: pdfBlob, error: dlErr } = await adminClient.storage
      .from("quiz-pdfs")
      .download(quizSet.pdf_path);

    if (dlErr || !pdfBlob) {
      console.error("PDF download error:", dlErr?.message);
      await markFailedAndLog(quizSet.id, { error: "pdf_download_failed", detail: dlErr?.message });
      return json({ error: `PDF юклашда хатолик: ${dlErr?.message ?? "unknown"}` }, 500);
    }

    // ── 2. Extract text ─────────────────────────────────────────
    let extractedText = "";
    try {
      const arrayBuffer = await pdfBlob.arrayBuffer();
      const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer));
      const { text } = await extractText(pdf, { mergePages: true });
      extractedText = (Array.isArray(text) ? text.join("\n") : text).trim();
    } catch (e) {
      console.error("PDF parse error:", e);
      await markFailedAndLog(quizSet.id, { error: "pdf_parse_failed" });
      return json({ error: "PDF файл таҳлил нашуд. Файл шикаста ёки химоялангандир." }, 500);
    }

    if (extractedText.length < 50) {
      await markFailedAndLog(quizSet.id, { error: "pdf_too_short", chars: extractedText.length });
      return json({ error: `PDF матни хеле кам (${extractedText.length} белги). Маводли PDF юкланг.` }, 400);
    }

    // Cap to ~28k chars to stay within Gemini context window
    const sourceText = extractedText.slice(0, 28000);

    // ── 3. Build prompt ─────────────────────────────────────────
    const langName = {
      tg: "Tajik (тоҷикӣ)",
      ru: "Russian (русский)",
      en: "English",
    }[(quizSet.language as string) ?? "tg"] ?? "Tajik (тоҷикӣ)";

    const types: string[] = Array.isArray(quizSet.question_types)
      ? quizSet.question_types
      : ["mcq"];

    const totalQ = Math.min(Number(quizSet.total_questions) || 10, 150);

    const prompt = `You are an expert university exam writer. Generate exactly ${totalQ} quiz questions from the SOURCE MATERIAL below.

Language: ${langName}
Difficulty: ${quizSet.difficulty ?? "medium"}
Allowed question types: ${types.join(", ")}
Distribute types roughly evenly across the allowed types.
Difficulty distribution target: 30% easy, 50% medium, 20% hard (adjust to overall difficulty setting).

STRICT RULES:
- Base every question STRICTLY on the SOURCE MATERIAL. Do NOT invent facts.
- question_type MUST be EXACTLY one of these four literal strings: "mcq", "true_false", "short_answer", "drag_drop". Do NOT use any other value (no "drag_drop_ordering", no "drag_drop_matching", no "multiple_choice").
- mcq: exactly 4 options array, one correct_index (0-3). No "all/none of the above".
- true_false: a clear factual statement, set correct_bool (true or false).
- short_answer: 1-3 expected_answers array (≤8 words each), case_sensitive=false.
- drag_drop (matching): set "mode":"matching" and pairs array with 4-6 {left, right} objects.
- drag_drop (ordering): set "mode":"ordering" and correct_order array of 4-6 strings.
- Every question MUST have: question_type, question_text, difficulty (easy|medium|hard), explanation (1-2 sentences), points (integer ≥1).
- DO NOT include any markdown, code fences, or extra commentary. Return ONLY the JSON.

Return exactly this JSON shape (no wrapping):
{
  "questions": [
    {
      "question_type": "mcq",
      "question_text": "...",
      "difficulty": "medium",
      "explanation": "...",
      "points": 1,
      "options": ["A","B","C","D"],
      "correct_index": 0
    },
    {
      "question_type": "true_false",
      "question_text": "...",
      "difficulty": "easy",
      "explanation": "...",
      "points": 1,
      "correct_bool": true
    },
    {
      "question_type": "short_answer",
      "question_text": "...",
      "difficulty": "medium",
      "explanation": "...",
      "points": 2,
      "expected_answers": ["answer1", "answer2"],
      "case_sensitive": false
    }
  ]
}

SOURCE MATERIAL:
"""
${sourceText}
"""`;

    // ── 4. Call AI (Lovable AI Gateway preferred, Gemini direct as fallback) ──
    let rawText = "";
    let usedModel = "";
    let tokensUsed: number | undefined;

    async function callLovableAI(): Promise<string> {
      const model = await getConfiguredModel(adminClient, "lovable", "google/gemini-2.5-flash");
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: "You are an expert exam writer. Output strictly valid JSON only, no markdown, no commentary." },
            { role: "user", content: prompt },
          ],
          temperature: 0.4,
          response_format: { type: "json_object" },
        }),
      });
      if (!resp.ok) {
        const t = await resp.text();
        throw new Error(`Lovable AI ${resp.status}: ${t.slice(0, 200)}`);
      }
      const d = await resp.json();
      usedModel = `lovable/${model}`;
      tokensUsed = d.usage?.total_tokens;
      return d.choices?.[0]?.message?.content ?? "";
    }

    async function callGeminiDirect(): Promise<string> {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 8192 },
        }),
      });
      if (!resp.ok) {
        const t = await resp.text();
        throw new Error(`Gemini ${resp.status}: ${t.slice(0, 200)}`);
      }
      const d = await resp.json();
      usedModel = `google/${GEMINI_MODEL}`;
      return d?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    try {
      if (LOVABLE_API_KEY) {
        try {
          rawText = await callLovableAI();
        } catch (e) {
          console.warn("Lovable AI failed, trying Gemini direct:", e);
          if (GEMINI_API_KEY) rawText = await callGeminiDirect();
          else throw e;
        }
      } else {
        rawText = await callGeminiDirect();
      }
    } catch (aiErr: any) {
      console.error("AI call failed:", aiErr);
      const msg = String(aiErr?.message ?? "");
      await markFailedAndLog(quizSet.id, { error: "ai_call_failed", detail: msg.slice(0, 300) });
      if (msg.includes("429")) return json({ error: "AI rate limit. Якчанд лаҳза баъдтар уриниб бинед." }, 429);
      if (msg.includes("402")) return json({ error: "AI кредитҳо тамом шуданд." }, 402);
      return json({ error: "AI серверга уланишда хатолик." }, 500);
    }

    if (!rawText) {
      await markFailedAndLog(quizSet.id, { error: "empty_ai_response" });
      return json({ error: "AI бўш жавоб қайтарди. Яна уриниб кўринг." }, 500);
    }

    let parsed: { questions: unknown[] };
    try {
      // Strip possible markdown fences Gemini might add despite instruction
      const clean = rawText
        .replace(/^```[a-z]*\n?/im, "")
        .replace(/```\s*$/m, "")
        .trim();
      parsed = JSON.parse(clean);
    } catch (parseErr) {
      console.error("JSON parse failed. Raw excerpt:", rawText.slice(0, 500));
      await markFailedAndLog(quizSet.id, { error: "json_parse_error", excerpt: rawText.slice(0, 200) });
      return json({ error: "AI JSON форматини бузди. Яна уриниб кўринг." }, 500);
    }

    const questions = (parsed.questions ?? []).filter(
      (q): q is Record<string, unknown> =>
        !!q && typeof (q as any).question_text === "string"
    );

    if (questions.length === 0) {
      await markFailedAndLog(quizSet.id, { error: "no_valid_questions" });
      return json({ error: "AI ягона савол ҳосил қила олмади. PDF мазмунини текширинг." }, 500);
    }

    // ── 6. Save questions ────────────────────────────────────────
    // Delete old questions (for regen support)
    await adminClient
      .from("quiz_set_questions")
      .delete()
      .eq("quiz_set_id", quizSet.id);

    const normalizeType = (raw: unknown): "mcq" | "true_false" | "short_answer" | "drag_drop" => {
      const s = String(raw ?? "").toLowerCase().replace(/[\s-]+/g, "_");
      if (s.includes("true") || s.includes("false") || s === "tf" || s === "boolean") return "true_false";
      if (s.includes("short") || s.includes("fill") || s.includes("text_answer")) return "short_answer";
      if (s.includes("drag") || s.includes("match") || s.includes("order") || s.includes("sort") || s.includes("pair")) return "drag_drop";
      return "mcq";
    };

    const rows = questions.map((q, idx) => {
      const t = normalizeType((q as any).question_type);
      const rawT = String((q as any).question_type ?? "").toLowerCase();
      const base: Record<string, unknown> = {
        quiz_set_id:   quizSet.id,
        position:      idx + 1,
        question_type: t,
        question_text: q.question_text,
        explanation:   (q.explanation as string) ?? null,
        difficulty:    (["easy","medium","hard"].includes(String(q.difficulty)) ? (q.difficulty as string) : "medium"),
        points:        typeof q.points === "number" ? q.points : 1,
        payload:       {} as Record<string, unknown>,
      };

      if (t === "mcq") {
        const opts = Array.isArray(q.options) ? (q.options as unknown[]).slice(0, 6) : [];
        base.payload = {
          options:       opts,
          correct_index: typeof q.correct_index === "number"
            ? Math.max(0, Math.min(opts.length - 1, q.correct_index))
            : 0,
        };
      } else if (t === "true_false") {
        base.payload = {
          correct_bool: typeof q.correct_bool === "boolean" ? q.correct_bool : true,
        };
      } else if (t === "short_answer") {
        base.payload = {
          expected_answers: Array.isArray(q.expected_answers) ? q.expected_answers : [],
          case_sensitive:   !!q.case_sensitive,
        };
      } else if (t === "drag_drop") {
        const isOrdering = (q as any).mode === "ordering"
          || rawT.includes("order") || rawT.includes("sort")
          || Array.isArray((q as any).correct_order);
        if (isOrdering) {
          base.payload = {
            mode:          "ordering",
            correct_order: Array.isArray(q.correct_order)
              ? q.correct_order
              : Array.isArray((q as any).items) ? (q as any).items : [],
          };
        } else {
          base.payload = {
            mode:  "matching",
            pairs: Array.isArray(q.pairs) ? q.pairs : [],
          };
        }
      }

      return base;
    });

    const { error: insertErr } = await adminClient
      .from("quiz_set_questions")
      .insert(rows);

    if (insertErr) {
      console.error("DB insert error:", insertErr.message);
      await markFailedAndLog(quizSet.id, {
        error:  "db_insert_failed",
        detail: insertErr.message,
      });
      return json({ error: `Саволҳо сақланмади: ${insertErr.message}` }, 500);
    }

    // ── 7. Mark ready ────────────────────────────────────────────
    await adminClient.from("quiz_sets").update({
      status:              "ready",
      total_questions:     rows.length,
      ai_model:            usedModel || GEMINI_MODEL,
      source_text_excerpt: sourceText.slice(0, 2000),
      ai_generation_meta: {
        generated_at:  new Date().toISOString(),
        source_chars:  extractedText.length,
        requested:     totalQ,
        produced:      rows.length,
        model:         usedModel || GEMINI_MODEL,
      },
    }).eq("id", quizSet.id);

    console.log(`✅ Quiz ${quizSet.id}: ${rows.length} questions generated`);
    await logAiOperation(adminClient, {
      userId: currentUserId, actorEmail: currentUserEmail, operation: "ai_quiz_generate",
      entityType: "quiz_sets", entityId: quizSet.id, model: usedModel || GEMINI_MODEL,
      tokensUsed, status: "success", durationMs: Date.now() - t0,
    });
    return json({ ok: true, generated: rows.length, quiz_set_id: quizSet.id });

  } catch (e) {
    console.error("ai-quiz-generate fatal error:", e);
    // Best-effort markFailed if we have a quiz_set_id in the body
    try {
      const bodyClone = await req.clone().json().catch(() => null);
      if (bodyClone?.quiz_set_id) {
        await markFailed(adminClient, bodyClone.quiz_set_id, {
          error: "fatal",
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    } catch { /* ignore */ }
    return json({ error: e instanceof Error ? e.message : "Unknown server error" }, 500);
  }
});

// ── Helpers ──────────────────────────────────────────────────────
async function markFailed(
  client: ReturnType<typeof createClient>,
  quizId: string,
  meta: Record<string, unknown>
) {
  await client
    .from("quiz_sets")
    .update({ status: "failed", ai_generation_meta: meta })
    .eq("id", quizId);
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
