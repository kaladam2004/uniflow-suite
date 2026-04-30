// Syllabus AI generator — produces structured syllabus sections from inputs + library RAG
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";

// Detect language by characters / common stopwords
function detectLanguage(text: string): "tg" | "ru" | "en" {
  const t = text.toLowerCase();
  // Tajik specific letters
  if (/[ҳқғҷӣӯ]/.test(t)) return "tg";
  // Cyrillic without tajik letters → Russian
  if (/[а-яё]/.test(t)) return "ru";
  return "en";
}

const LANG_LABEL: Record<string, string> = {
  tg: "тоҷикӣ (Tajik)",
  ru: "русский (Russian)",
  en: "English",
};

interface GenerateBody {
  syllabus_id: string;
  subject_name: string;
  subject_code?: string;
  credits?: number;
  total_hours?: number;
  semester_label?: string;
  group_name?: string;
  teacher_name?: string;
  description_input?: string;   // teacher's free-form short input
  objectives_input?: string;
  source_book_ids?: string[];
  weeks?: number;               // default 15
  lectures_per_week?: number;
  practice_per_week?: number;
}

const SYSTEM_PROMPT = (lang: string) => `You are an academic syllabus generation assistant for Tajik universities (DDHBST). 
You MUST respond ONLY in ${LANG_LABEL[lang]}.
Generate a complete, structured syllabus following the standard 15-section template (I-XV).
Output STRICTLY valid JSON matching the schema provided. Do NOT include markdown fences or commentary.
When library source excerpts are provided, base the literature section (IX) and content (V) on them and cite book titles.`;

const USER_TEMPLATE = (b: GenerateBody, sources: string, lang: string) => `
Generate a syllabus in ${LANG_LABEL[lang]} for:
- Subject: ${b.subject_name} (${b.subject_code ?? ""})
- Credits: ${b.credits ?? 5}
- Total hours: ${b.total_hours ?? 150}
- Semester: ${b.semester_label ?? ""}
- Group: ${b.group_name ?? ""}
- Teacher: ${b.teacher_name ?? ""}
- Weeks: ${b.weeks ?? 15}
- Lectures per week: ${b.lectures_per_week ?? 2}
- Practice per week: ${b.practice_per_week ?? 2}

Teacher's brief description:
${b.description_input ?? "(none)"}

Teacher's objectives input:
${b.objectives_input ?? "(none)"}

${sources ? `Available library source excerpts (use these for content & literature):\n${sources}\n` : ""}

Return JSON with this exact shape:
{
  "title": "string",
  "section_iii_description": { "summary": "string (2-4 paragraphs)", "prerequisites": "string" },
  "objectives": "string (3-6 numbered objectives)",
  "section_v_content": { "modules": [{ "title": "string", "topics": ["string"] }] },
  "section_vi_practice": { "items": [{ "topic": "string", "hours": number, "outcome": "string" }] },
  "section_vii_coursework": { "themes": ["string"], "requirements": "string" },
  "section_viii_lab": { "labs": [{ "title": "string", "hours": number, "tools": "string" }] },
  "section_ix_literature": { "main": ["string"], "additional": ["string"], "online": ["string"] },
  "section_x_technical": { "software": ["string"], "hardware": ["string"], "rooms": ["string"] },
  "section_xi_methodology": { "methods": ["string"], "assessment_methods": ["string"] },
  "section_xii_independent": { "tasks": [{ "topic": "string", "hours": number, "form": "string" }] },
  "calendar_plan": [
    { "week": 1, "lecture_topic": "string", "practice_topic": "string", "hours_lecture": 2, "hours_practice": 2, "srs": "string" }
  ]
}
Generate exactly ${b.weeks ?? 15} weeks in calendar_plan. Be concrete and academically rigorous.`;

async function callLLM(system: string, user: string): Promise<string> {
  // Try GROQ first
  if (GROQ_API_KEY) {
    try {
      const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          temperature: 0.4,
          response_format: { type: "json_object" },
          max_tokens: 8000,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        return data.choices?.[0]?.message?.content ?? "{}";
      }
      console.warn("GROQ failed:", resp.status, await resp.text());
    } catch (e) {
      console.warn("GROQ error:", e);
    }
  }
  // Fallback to Lovable AI Gateway (Gemini)
  if (LOVABLE_API_KEY) {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.4,
        response_format: { type: "json_object" },
      }),
    });
    if (!resp.ok) throw new Error(`Lovable AI failed: ${resp.status} ${await resp.text()}`);
    const data = await resp.json();
    return data.choices?.[0]?.message?.content ?? "{}";
  }
  throw new Error("No AI provider configured");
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
    const userId = userData.user.id;

    const body = (await req.json()) as GenerateBody;
    if (!body.syllabus_id || !body.subject_name) {
      return json({ error: "syllabus_id and subject_name required" }, 400);
    }

    const detectionInput = `${body.subject_name} ${body.description_input ?? ""} ${body.objectives_input ?? ""}`;
    const lang = detectLanguage(detectionInput);

    // Fetch source excerpts from selected books (top relevant chunks)
    let sourcesText = "";
    if (body.source_book_ids && body.source_book_ids.length > 0) {
      const { data: chunks } = await userClient.rpc("search_book_chunks_text", {
        query_text: body.subject_name + " " + (body.description_input ?? ""),
        match_count: 10,
        filter_book_ids: body.source_book_ids,
      });
      if (chunks && chunks.length > 0) {
        sourcesText = (chunks as any[])
          .map((c, i) => `[${i + 1}] ${c.book_title ?? ""} — ${c.content?.slice(0, 600) ?? ""}`)
          .join("\n\n");
      }
    }

    // Create AI run record
    const { data: runRow } = await userClient
      .from("syllabus_ai_runs")
      .insert({
        syllabus_id: body.syllabus_id,
        user_id: userId,
        language: lang,
        source_book_ids: body.source_book_ids ?? [],
        prompt_input: body as any,
        status: "running",
        model: GROQ_API_KEY ? "groq/llama-3.3-70b" : "google/gemini-2.5-pro",
      })
      .select()
      .single();

    let raw = "";
    try {
      raw = await callLLM(SYSTEM_PROMPT(lang), USER_TEMPLATE(body, sourcesText, lang));
    } catch (e: any) {
      if (runRow) {
        await userClient.from("syllabus_ai_runs").update({
          status: "failed",
          error: e.message,
          completed_at: new Date().toISOString(),
        }).eq("id", runRow.id);
      }
      return json({ error: e.message }, 500);
    }

    let parsed: any = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Strip code fences if present
      const cleaned = raw.replace(/```json\s*/g, "").replace(/```/g, "").trim();
      try { parsed = JSON.parse(cleaned); } catch { parsed = { raw }; }
    }

    if (runRow) {
      await userClient.from("syllabus_ai_runs").update({
        status: "completed",
        ai_output: parsed,
        completed_at: new Date().toISOString(),
      }).eq("id", runRow.id);
    }

    return json({
      language: lang,
      generated: parsed,
      sources_used: body.source_book_ids ?? [],
    });
  } catch (e: any) {
    console.error("syllabus-generate error:", e);
    return json({ error: e.message ?? "Server error" }, 500);
  }
});
