// AI Quiz Generator — PDF → text → Gemini 2.5 Flash → quiz_set_questions
// Inputs: { quiz_set_id: string }
// The quiz_set must already exist in 'draft' status with pdf_path set.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
// @ts-ignore - npm specifier for Deno
import { extractText, getDocumentProxy } from "https://esm.sh/unpdf@0.12.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.5-flash";

interface GenerateBody {
  quiz_set_id: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      return json({ error: "LOVABLE_API_KEY not configured" }, 500);
    }

    // Auth client (uses caller JWT for RLS-protected reads)
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: authErr } = await userClient.auth.getClaims(
      token,
    );
    if (authErr || !claims?.claims?.sub) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = claims.claims.sub;

    // Service client for storage download + privileged updates
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    const body = (await req.json()) as GenerateBody;
    if (!body?.quiz_set_id) {
      return json({ error: "quiz_set_id is required" }, 400);
    }

    // Fetch quiz set (RLS-checked via userClient)
    const { data: quizSet, error: qsErr } = await userClient
      .from("quiz_sets")
      .select("*")
      .eq("id", body.quiz_set_id)
      .maybeSingle();

    if (qsErr || !quizSet) {
      return json({ error: "Quiz set not found or access denied" }, 404);
    }
    if (quizSet.created_by !== userId) {
      return json({ error: "Only the creator can regenerate" }, 403);
    }
    if (!quizSet.pdf_path) {
      return json({ error: "Quiz set has no PDF attached" }, 400);
    }

    // Mark generating
    await adminClient
      .from("quiz_sets")
      .update({ status: "generating" })
      .eq("id", quizSet.id);

    // Download PDF
    const { data: pdfBlob, error: dlErr } = await adminClient.storage
      .from("quiz-pdfs")
      .download(quizSet.pdf_path);

    if (dlErr || !pdfBlob) {
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: dlErr?.message ?? "download failed" },
        })
        .eq("id", quizSet.id);
      return json({ error: "Failed to download PDF" }, 500);
    }

    // Parse PDF → text
    let extractedText = "";
    try {
      const arrayBuffer = await pdfBlob.arrayBuffer();
      const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer));
      const { text } = await extractText(pdf, { mergePages: true });
      extractedText = (Array.isArray(text) ? text.join("\n") : text).trim();
    } catch (e) {
      console.error("PDF parse error", e);
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: "pdf_parse_failed" },
        })
        .eq("id", quizSet.id);
      return json({ error: "Failed to parse PDF" }, 500);
    }

    if (extractedText.length < 100) {
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: "pdf_too_short", chars: extractedText.length },
        })
        .eq("id", quizSet.id);
      return json({ error: "PDF text too short to generate quiz" }, 400);
    }

    // Cap text to ~30k chars to stay within model context
    const sourceText = extractedText.slice(0, 30000);

    const langName = { tg: "Tajik (тоҷикӣ)", ru: "Russian (русский)", en: "English" }[
      quizSet.language as "tg" | "ru" | "en"
    ];

    const types = quizSet.question_types as string[];
    const totalQ = quizSet.total_questions || 10;

    const systemPrompt =
      `You are an expert exam writer for a university LMS. Generate a high-quality quiz strictly from the provided source material. Respond in ${langName}. Use only facts present in the source — do NOT hallucinate.`;

    const userPrompt = `Generate exactly ${totalQ} quiz questions based on the source material below.
Difficulty: ${quizSet.difficulty}.
Allowed question types: ${types.join(", ")}.
Distribute the question types roughly evenly across the requested types.

Rules:
- For "mcq": provide exactly 4 plausible options and a single correct_index (0-3). Avoid "all of the above" / "none of the above".
- For "true_false": question_text is a clear statement; set correct_bool to true or false. No options needed.
- For "short_answer": provide 1–3 expected_answers as short factual strings (≤ 8 words each). Set case_sensitive=false.
- For "drag_drop":
    * mode="matching": provide 4–6 pairs as { left, right }. The student matches left to right.
    * mode="ordering": provide 4–6 items in correct_order (the student must reorder them).
- Each question must include a brief "explanation" (1–2 sentences) citing the source.
- Difficulty per question: easy | medium | hard.

SOURCE MATERIAL:
"""
${sourceText}
"""`;

    const tools = [
      {
        type: "function",
        function: {
          name: "emit_quiz",
          description: "Return the generated quiz",
          parameters: {
            type: "object",
            properties: {
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    question_type: { type: "string", enum: ["mcq", "true_false", "short_answer", "drag_drop"] },
                    question_text: { type: "string" },
                    explanation: { type: "string" },
                    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
                    points: { type: "number" },
                    // MCQ
                    options: { type: "array", items: { type: "string" } },
                    correct_index: { type: "integer" },
                    // TRUE_FALSE
                    correct_bool: { type: "boolean" },
                    // SHORT
                    expected_answers: { type: "array", items: { type: "string" } },
                    case_sensitive: { type: "boolean" },
                    // DRAG_DROP
                    mode: { type: "string", enum: ["matching", "ordering"] },
                    pairs: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: { left: { type: "string" }, right: { type: "string" } },
                        required: ["left", "right"],
                      },
                    },
                    items: { type: "array", items: { type: "string" } },
                    correct_order: { type: "array", items: { type: "string" } },
                  },
                  required: ["question_type", "question_text", "explanation", "difficulty"],
                },
              },
            },
            required: ["questions"],
          },
        },
      },
    ];

    // Call Lovable AI Gateway
    const aiResp = await fetch(AI_GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools,
        tool_choice: { type: "function", function: { name: "emit_quiz" } },
      }),
    });

    if (!aiResp.ok) {
      const errText = await aiResp.text();
      console.error("AI gateway error:", aiResp.status, errText);
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: "ai_gateway", status: aiResp.status },
        })
        .eq("id", quizSet.id);
      if (aiResp.status === 429) {
        return json({ error: "Rate limit exceeded. Please try again shortly." }, 429);
      }
      if (aiResp.status === 402) {
        return json({ error: "AI credits exhausted. Add funds to continue." }, 402);
      }
      return json({ error: "AI generation failed" }, 500);
    }

    const aiData = await aiResp.json();
    const toolCall = aiData?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: "no_tool_call", raw: aiData },
        })
        .eq("id", quizSet.id);
      return json({ error: "AI did not return structured output" }, 500);
    }

    let parsed: { questions: any[] };
    try {
      parsed = JSON.parse(toolCall.function.arguments);
    } catch {
      await adminClient
        .from("quiz_sets")
        .update({ status: "failed", ai_generation_meta: { error: "json_parse" } })
        .eq("id", quizSet.id);
      return json({ error: "Invalid JSON from AI" }, 500);
    }

    const questions = (parsed.questions ?? []).filter((q) => q?.question_text);
    if (questions.length === 0) {
      await adminClient
        .from("quiz_sets")
        .update({ status: "failed", ai_generation_meta: { error: "no_questions" } })
        .eq("id", quizSet.id);
      return json({ error: "AI returned no usable questions" }, 500);
    }

    // Wipe any prior questions for this set (regen)
    await adminClient
      .from("quiz_set_questions")
      .delete()
      .eq("quiz_set_id", quizSet.id);

    const rows = questions.map((q, idx) => {
      const base = {
        quiz_set_id: quizSet.id,
        position: idx + 1,
        question_type: q.question_type,
        question_text: q.question_text,
        explanation: q.explanation ?? null,
        difficulty: q.difficulty ?? null,
        points: typeof q.points === "number" ? q.points : 1,
        payload: {} as Record<string, unknown>,
      };
      if (q.question_type === "mcq") {
        base.payload = {
          options: Array.isArray(q.options) ? q.options.slice(0, 6) : [],
          correct_index: typeof q.correct_index === "number" ? q.correct_index : 0,
        };
      } else if (q.question_type === "true_false") {
        base.payload = {
          correct_bool: typeof q.correct_bool === "boolean" ? q.correct_bool : true,
        };
      } else if (q.question_type === "short_answer") {
        base.payload = {
          expected_answers: Array.isArray(q.expected_answers) ? q.expected_answers : [],
          case_sensitive: !!q.case_sensitive,
        };
      } else if (q.question_type === "drag_drop") {
        if (q.mode === "ordering") {
          base.payload = {
            mode: "ordering",
            correct_order: Array.isArray(q.correct_order) ? q.correct_order : (q.items ?? []),
          };
        } else {
          base.payload = {
            mode: "matching",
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
      console.error("Insert error", insertErr);
      await adminClient
        .from("quiz_sets")
        .update({
          status: "failed",
          ai_generation_meta: { error: "insert_failed", detail: insertErr.message },
        })
        .eq("id", quizSet.id);
      return json({ error: "Failed to save questions" }, 500);
    }

    await adminClient
      .from("quiz_sets")
      .update({
        status: "ready",
        total_questions: rows.length,
        ai_model: DEFAULT_MODEL,
        source_text_excerpt: sourceText.slice(0, 2000),
        ai_generation_meta: {
          generated_at: new Date().toISOString(),
          source_chars: extractedText.length,
          requested: totalQ,
          produced: rows.length,
        },
      })
      .eq("id", quizSet.id);

    return json({ ok: true, generated: rows.length, quiz_set_id: quizSet.id });
  } catch (e) {
    console.error("ai-quiz-generate fatal", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
