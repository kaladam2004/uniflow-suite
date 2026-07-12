// Syllabus AI generator — production-grade multi-stage academic pipeline.
// Stage A: Curriculum architect (outcomes + topic graph + week skeleton, with Bloom mapping)
// Stage B: Content expander (lectures, practice, assessment, literature)
// Output shape is backward-compatible with the existing wizard / DB columns.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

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
// syllabus_ai_runs is RLS-scoped to the caller's own rows (fine with
// userClient); ai_logs is RLS-scoped to super_admin, so it needs its own
// service-role client just like every other AI function in this codebase.
const admin = createClient(SUPABASE_URL, SERVICE_KEY);

const PRIMARY_MODEL = "google/gemini-2.5-pro";
const FALLBACK_MODEL = "google/gemini-2.5-flash";

function detectLanguage(text: string): "tg" | "ru" | "en" {
  const t = text.toLowerCase();
  if (/[ҳқғҷӣӯ]/.test(t)) return "tg";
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
  description_input?: string;
  target_language?: "tg" | "ru" | "en";
  outcomes?: { know: string; able: string; master: string };
  manual_topics?: { name: string; lecture_hours: number; practice_hours: number }[];
  source_book_ids?: string[];
  weeks?: number;
}

// ─────────────────────────── LLM call ───────────────────────────
async function callLLM(
  system: string,
  user: string,
  opts: { temperature?: number; model?: string; maxTokens?: number } = {},
): Promise<string> {
  const model = opts.model ?? PRIMARY_MODEL;
  const temperature = opts.temperature ?? 0.35;

  if (LOVABLE_API_KEY) {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
        response_format: { type: "json_object" },
      }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return data.choices?.[0]?.message?.content ?? "{}";
    }
    const txt = await resp.text();
    console.warn(`Lovable AI failed (${model}):`, resp.status, txt.slice(0, 200));
    if (resp.status === 429) throw new Error("AI rate limit. Якчанд лаҳза баъдтар кӯшиш кунед.");
    if (resp.status === 402) throw new Error("AI кредитҳо тамом шуданд.");
    // Try fallback model once (guard on FALLBACK_MODEL itself so this can
    // never loop, regardless of what the configured primary model is)
    if (model !== FALLBACK_MODEL) {
      console.warn("Retrying with fallback model:", FALLBACK_MODEL);
      return callLLM(system, user, { ...opts, model: FALLBACK_MODEL });
    }
  }

  if (GROQ_API_KEY) {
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
        temperature,
        response_format: { type: "json_object" },
        max_tokens: opts.maxTokens ?? 8000,
      }),
    });
    if (!resp.ok) throw new Error(`GROQ failed: ${resp.status} ${(await resp.text()).slice(0, 200)}`);
    const data = await resp.json();
    return data.choices?.[0]?.message?.content ?? "{}";
  }

  throw new Error("No AI provider configured");
}

function safeParse(raw: string): any {
  try { return JSON.parse(raw); } catch {}
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```/g, "").trim();
  try { return JSON.parse(cleaned); } catch {}
  // Last resort: find first { ... last }
  const i = raw.indexOf("{"), j = raw.lastIndexOf("}");
  if (i >= 0 && j > i) {
    try { return JSON.parse(raw.slice(i, j + 1)); } catch {}
  }
  return null;
}

// ─────────────────── Stage A — Curriculum Architect ───────────────────
const STAGE_A_SYSTEM = (lang: string) => `You are a senior university curriculum designer and accreditation reviewer for Tajik higher education (DDHBST / kredit system, aligned with Bologna).
Your job in this stage is the PEDAGOGICAL ARCHITECTURE only — not full content yet.

LANGUAGE: Respond ONLY in ${LANG_LABEL[lang]}. All field values, topic names, outcomes — every string — must be in this language. Do not mix languages.

QUALITY BAR:
- Think like a department chair preparing a syllabus for accreditation review.
- Learning outcomes MUST be measurable, action-verb based, mapped to Bloom's taxonomy levels (Remember/Understand/Apply/Analyze/Evaluate/Create).
- The topic graph must follow prerequisite ordering — foundational concepts before applied ones.
- Hours must add up coherently: sum of (lecture_hours + practice_hours + lab_hours + srs_hours) across all weeks ≈ total_hours.
- Module/topic count should match credit load (typically 4–6 modules for 5 credits).
- Each topic must have a one-line pedagogical rationale (why it belongs at this point).

Output STRICT JSON only. No markdown, no commentary, no fences.`;

const STAGE_A_USER = (b: GenerateBody, sources: string) => `Design the curriculum architecture for the following course.

Course meta:
- Subject: ${b.subject_name}${b.subject_code ? ` (${b.subject_code})` : ""}
- Credits: ${b.credits ?? 5}
- Total contact hours target: ${b.total_hours ?? 150}
- Semester: ${b.semester_label ?? "current"}
- Group: ${b.group_name ?? "—"}
- Weeks: ${b.weeks ?? 15}
- Teacher's brief: ${b.description_input || "(none — infer from subject name)"}

${b.outcomes?.know || b.outcomes?.able || b.outcomes?.master ? `Teacher's outcome hints (refine, do not just copy):
- Know: ${b.outcomes?.know || "(generate)"}
- Be able to: ${b.outcomes?.able || "(generate)"}
- Master: ${b.outcomes?.master || "(generate)"}` : "No outcome hints — generate professional outcomes from scratch."}

${b.manual_topics && b.manual_topics.length > 0 ? `MANDATORY TOPICS (teacher-provided, must appear with EXACTLY these names and hours):
${b.manual_topics.map((t, i) => `${i + 1}. ${t.name} — lecture ${t.lecture_hours}h, practice ${t.practice_hours}h`).join("\n")}
You may group them into 4–6 modules and order them logically, but do not rename or drop any.` : "No mandatory topics — design a full topic graph yourself."}

${sources ? `Library source excerpts (use to ground topic selection and depth):
${sources}` : ""}

Return JSON matching EXACTLY:
{
  "course_summary": "string — 2 paragraphs describing course philosophy, scope, place in curriculum",
  "prerequisites": "string — what students should already know",
  "outcomes": {
    "know": ["string — Bloom Remember/Understand level, measurable"],
    "able": ["string — Bloom Apply/Analyze level, measurable"],
    "master": ["string — Bloom Evaluate/Create level, measurable"]
  },
  "competencies": ["string — 3–5 professional competencies the course develops"],
  "modules": [
    {
      "title": "string",
      "rationale": "string — one-line pedagogical justification",
      "topics": [
        {
          "name": "string",
          "lecture_hours": number,
          "practice_hours": number,
          "lab_hours": number,
          "srs_hours": number,
          "bloom_level": "Remember|Understand|Apply|Analyze|Evaluate|Create",
          "prerequisites": ["string — names of earlier topics this depends on"]
        }
      ]
    }
  ],
  "week_skeleton": [
    { "week": number, "module_index": number, "topic_index_in_module": number, "focus": "lecture|practice|lab|review|exam" }
  ]
}`;

// ─────────────────── Stage B — Content Expander ───────────────────
const STAGE_B_SYSTEM = (lang: string) => `You are a master university lecturer writing the FULL CONTENT of a syllabus given an approved curriculum architecture.

LANGUAGE: Respond ONLY in ${LANG_LABEL[lang]}.

QUALITY BAR:
- Lecture content per topic must include: key concepts (3–6 bullets), 1–2 worked examples or case studies, and a "common misconceptions" note where relevant.
- Practical tasks must be concrete, gradable, and aligned to the topic's Bloom level.
- Independent work (SRS) must be a real assignment (essay, project step, problem set), not vague reading.
- Assessment must follow Tajik DDHBST rating: 2 rating attestations (R1, R2), final exam (E). Show point distribution.
- Literature must separate main textbook (≤5), additional sources (≤8), online resources (≤5). If library sources were provided, prefer them and cite by title.
- Calendar plan must cover every week with both lecture and practice topics; week numbers must match the architecture.

Output STRICT JSON only. Use the schema literally. No markdown.`;

const STAGE_B_USER = (architecture: any, b: GenerateBody, sources: string) => `Expand the following approved architecture into a complete syllabus.

Course: ${b.subject_name}${b.subject_code ? ` (${b.subject_code})` : ""}
Credits: ${b.credits ?? 5} · Hours: ${b.total_hours ?? 150} · Weeks: ${b.weeks ?? 15}

APPROVED ARCHITECTURE (do not contradict this):
${JSON.stringify(architecture, null, 2)}

${sources ? `Library sources to cite where relevant:
${sources}` : ""}

Return JSON EXACTLY matching:
{
  "title": "string — full course title",
  "section_iii_description": {
    "summary": "string — 2–4 paragraphs",
    "prerequisites": "string"
  },
  "objectives": "string — narrative combining know/able/master outcomes",
  "section_v_content": {
    "modules": [
      {
        "title": "string (module name from architecture)",
        "topics": [
          "string — TOPIC NAME: key concepts (•), worked example, common misconceptions"
        ]
      }
    ]
  },
  "section_vi_practice": {
    "items": [
      { "topic": "string", "hours": number, "outcome": "string — concrete deliverable + grading hint" }
    ]
  },
  "section_vii_coursework": {
    "themes": ["string — 6–10 coursework topic suggestions"],
    "requirements": "string — structure, length, deadlines, evaluation criteria"
  },
  "section_viii_lab": {
    "labs": [{ "title": "string", "hours": number, "tools": "string" }]
  },
  "section_ix_literature": {
    "main": ["string — Author, Title, Publisher, Year"],
    "additional": ["string"],
    "online": ["string — URL with description"]
  },
  "section_x_technical": {
    "software": ["string"],
    "hardware": ["string"],
    "rooms": ["string"]
  },
  "section_xi_methodology": {
    "methods": ["string — pedagogical methods e.g. flipped classroom, case method"],
    "assessment_methods": ["string — e.g. R1 (0–20), R2 (0–20), exam (0–40), attendance (0–20), with total 100"]
  },
  "section_xii_independent": {
    "tasks": [{ "topic": "string", "hours": number, "form": "string — essay|project|problem set|presentation" }]
  },
  "calendar_plan": [
    { "week": number, "lecture_topic": "string", "practice_topic": "string", "hours_lecture": number, "hours_practice": number, "srs": "string — independent work for the week" }
  ]
}`;

// ─────────────────── Validator ───────────────────
function validateOutput(out: any, b: GenerateBody): string[] {
  const errs: string[] = [];
  if (!out || typeof out !== "object") return ["empty output"];
  if (!out.title) errs.push("missing title");
  if (!out.section_v_content?.modules?.length) errs.push("missing modules");
  if (!Array.isArray(out.calendar_plan) || out.calendar_plan.length < 4) errs.push("calendar_plan too short");
  if (!out.section_ix_literature?.main?.length) errs.push("missing main literature");
  if (b.manual_topics?.length) {
    const flat = JSON.stringify(out.section_v_content?.modules ?? "") + JSON.stringify(out.calendar_plan ?? "");
    const missing = b.manual_topics.filter(t => t.name && !flat.includes(t.name.slice(0, Math.min(20, t.name.length))));
    if (missing.length > b.manual_topics.length / 2) errs.push("manual topics largely missing");
  }
  return errs;
}

// ─────────────────── HTTP handler ───────────────────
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

    const { data: roleRows } = await userClient
      .from("user_roles").select("role")
      .eq("user_id", userId).is("revoked_at", null);
    const allowed = new Set([
      "teacher", "head_of_department", "academic_council",
      "dean", "vice_dean", "super_admin", "rector",
    ]);
    if (!(roleRows ?? []).some((r: any) => allowed.has(r.role))) {
      return json({ error: "Шумо барои тавлиди силлабус ҳуқуқ надоред." }, 403);
    }

    const body = (await req.json()) as GenerateBody;
    if (!body.syllabus_id || !body.subject_name) {
      return json({ error: "syllabus_id and subject_name required" }, 400);
    }

    const detectionInput = `${body.subject_name} ${body.description_input ?? ""}`;
    const lang = body.target_language || detectLanguage(detectionInput);

    // Source retrieval — prefer semantic search if available, fallback to keyword
    let sourcesText = "";
    if (body.source_book_ids && body.source_book_ids.length > 0) {
      const query = body.subject_name + " " + (body.description_input ?? "");
      let chunks: any[] | null = null;

      // Try semantic search if pgvector + embedding API are available
      if (LOVABLE_API_KEY) {
        try {
          const embResp = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
            method: "POST",
            headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "google/gemini-embedding-001", input: query, dimensions: 768 }),
          });
          if (embResp.ok) {
            const ej = await embResp.json();
            const vec = ej.data?.[0]?.embedding;
            if (Array.isArray(vec)) {
              const { data: sem } = await userClient.rpc("match_book_chunks", {
                query_embedding: JSON.stringify(vec),
                match_count: 12,
                similarity_threshold: 0.3,
                filter_book_ids: body.source_book_ids,
              });
              if (sem && (sem as any[]).length) chunks = sem as any[];
            }
          }
        } catch (e) {
          console.warn("Semantic search failed, will use keyword:", e);
        }
      }
      if (!chunks) {
        const { data: kw } = await userClient.rpc("search_book_chunks_text", {
          query_text: query, match_count: 12, filter_book_ids: body.source_book_ids,
        });
        chunks = (kw as any[]) ?? null;
      }
      if (chunks && chunks.length) {
        sourcesText = chunks
          .map((c, i) => `[${i + 1}] ${c.book_title ?? ""} — ${(c.content ?? "").slice(0, 600)}`)
          .join("\n\n");
      }
    }

    // Create run record
    const { data: runRow } = await userClient
      .from("syllabus_ai_runs")
      .insert({
        syllabus_id: body.syllabus_id,
        user_id: userId,
        language: lang,
        source_book_ids: body.source_book_ids ?? [],
        prompt_input: body as any,
        status: "running",
        model: LOVABLE_API_KEY ? `${PRIMARY_MODEL} (2-stage)` : "groq/llama-3.3-70b",
      })
      .select().single();

    const t0 = Date.now();
    let architecture: any = null;
    let expanded: any = null;
    const stages: Record<string, number> = {};
    const primaryModel = LOVABLE_API_KEY ? await getConfiguredModel(admin, "lovable", PRIMARY_MODEL) : "llama-3.3-70b-versatile";

    try {
      // ───── Stage A ─────
      const tA = Date.now();
      const rawA = await callLLM(STAGE_A_SYSTEM(lang), STAGE_A_USER(body, sourcesText), {
        temperature: 0.4,
        model: primaryModel,
      });
      architecture = safeParse(rawA);
      if (!architecture?.modules?.length) {
        throw new Error("Stage A failed to produce a valid architecture");
      }
      stages.stage_a_ms = Date.now() - tA;

      // ───── Stage B ─────
      const tB = Date.now();
      const rawB = await callLLM(STAGE_B_SYSTEM(lang), STAGE_B_USER(architecture, body, sourcesText), {
        temperature: 0.35,
        model: primaryModel,
      });
      expanded = safeParse(rawB);
      stages.stage_b_ms = Date.now() - tB;

      // ───── Validation + 1 retry ─────
      let errs = validateOutput(expanded, body);
      if (errs.length) {
        console.warn("Stage B validation errors, retrying once:", errs);
        const tR = Date.now();
        const rawR = await callLLM(
          STAGE_B_SYSTEM(lang),
          STAGE_B_USER(architecture, body, sourcesText) +
            `\n\nPREVIOUS ATTEMPT HAD THESE ISSUES — fix them: ${errs.join("; ")}`,
          { temperature: 0.3, model: primaryModel },
        );
        const retry = safeParse(rawR);
        const retryErrs = validateOutput(retry, body);
        if (retryErrs.length < errs.length) { expanded = retry; errs = retryErrs; }
        stages.stage_b_retry_ms = Date.now() - tR;
      }
    } catch (e: any) {
      if (runRow) {
        await userClient.from("syllabus_ai_runs").update({
          status: "failed",
          error: e.message,
          completed_at: new Date().toISOString(),
        }).eq("id", runRow.id);
      }
      await logAiOperation(admin, {
        userId, actorEmail: userData.user.email, operation: "syllabus_generate",
        entityType: "syllabi", entityId: body.syllabus_id, model: primaryModel,
        status: "failed", errorMsg: e.message, durationMs: Date.now() - t0,
      });
      return json({ error: e.message }, 500);
    }

    // Merge architecture metadata into output for downstream display
    const merged = {
      ...expanded,
      _architecture: {
        outcomes: architecture?.outcomes,
        competencies: architecture?.competencies,
        modules_meta: architecture?.modules?.map((m: any) => ({
          title: m.title, rationale: m.rationale,
        })),
      },
    };

    stages.total_ms = Date.now() - t0;

    if (runRow) {
      await userClient.from("syllabus_ai_runs").update({
        status: "completed",
        ai_output: merged,
        completed_at: new Date().toISOString(),
      }).eq("id", runRow.id);
    }

    await logAiOperation(admin, {
      userId, actorEmail: userData.user.email, operation: "syllabus_generate",
      entityType: "syllabi", entityId: body.syllabus_id, model: primaryModel,
      status: "success", durationMs: stages.total_ms,
    });

    return json({
      language: lang,
      generated: merged,
      sources_used: body.source_book_ids ?? [],
      timing: stages,
    });
  } catch (e: any) {
    console.error("syllabus-generate error:", e);
    return json({ error: e.message ?? "Server error" }, 500);
  }
});
