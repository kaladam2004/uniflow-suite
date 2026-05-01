// AI Assistant — RBAC-scoped tool-calling chatbot for university analytics.
// Tools are server-defined; LLM can only invoke whitelisted ones.
// All DB queries run via userClient → RLS enforces row-level access automatically.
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

// ───────────────────────── TOOL DEFINITIONS (OpenAI tool-call schema) ─────────────────────────
const TOOLS = [
  {
    type: "function",
    function: {
      name: "list_student_debtors",
      description: "List students with unpaid balance on their tuition contracts. Returns student name, group, balance amount.",
      parameters: {
        type: "object",
        properties: {
          min_balance: { type: "number", description: "Minimum debt amount (default 1)", default: 1 },
          limit: { type: "integer", default: 50 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_at_risk_students",
      description: "List students flagged as at-risk (medium/high/critical) by the risk engine. Useful for HoD/dean to follow up.",
      parameters: {
        type: "object",
        properties: {
          risk_level: { type: "string", enum: ["medium", "high", "critical"], default: "high" },
          limit: { type: "integer", default: 50 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_failing_students",
      description: "List students with failing final results (grade F or score below 50). Group by subject if requested.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", default: 50 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "faculty_performance_summary",
      description: "Aggregate performance metrics: average final score, pass rate, total students per faculty/group.",
      parameters: {
        type: "object",
        properties: {
          group_by: { type: "string", enum: ["faculty", "group"], default: "faculty" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "count_students_by_status",
      description: "Count students grouped by their status (active, expelled, graduated, academic_leave, transferred).",
      parameters: { type: "object", properties: {} },
    },
  },
];

// ───────────────────────── TOOL EXECUTORS ─────────────────────────
type SB = ReturnType<typeof createClient>;

async function exec_list_student_debtors(sb: SB, args: any) {
  const min = Math.max(1, Number(args?.min_balance ?? 1));
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  const { data, error } = await sb
    .from("student_contracts")
    .select("balance_amount, contract_number, status, student:students(student_id_number, group:groups(name), profile:profiles!students_user_id_fkey(first_name, last_name))")
    .gte("balance_amount", min)
    .order("balance_amount", { ascending: false })
    .limit(lim);
  if (error) return { error: error.message };
  const rows = (data ?? []).map((r: any) => ({
    student: `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.trim(),
    student_number: r.student?.student_id_number,
    group: r.student?.group?.name,
    contract: r.contract_number,
    balance: Number(r.balance_amount ?? 0),
    status: r.status,
  }));
  return { count: rows.length, rows };
}

async function exec_list_at_risk_students(sb: SB, args: any) {
  const level = (args?.risk_level ?? "high") as string;
  const allowed = ["medium", "high", "critical"];
  if (!allowed.includes(level)) return { error: "invalid risk_level" };
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  const levels = level === "medium" ? ["medium", "high", "critical"]
    : level === "high" ? ["high", "critical"] : ["critical"];
  const { data, error } = await sb
    .from("risk_scores")
    .select("risk_level, composite_score, attendance_score, rating_score, student:students(user_id, student_id_number, group:groups(name))")
    .in("risk_level", levels)
    .order("composite_score", { ascending: true })
    .limit(lim);
  // Fetch profiles separately to avoid FK ambiguity
  const userIds = Array.from(new Set((data ?? []).map((r: any) => r.student?.user_id).filter(Boolean)));
  const profMap = new Map<string, { first_name: string | null; last_name: string | null }>();
  if (userIds.length) {
    const { data: profs } = await sb.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
    for (const p of (profs ?? []) as any[]) profMap.set(p.user_id, p);
  }
  if (error) return { error: error.message };
  const rows = (data ?? []).map((r: any) => {
    const p = profMap.get(r.student?.user_id);
    return {
      student: `${p?.last_name ?? ""} ${p?.first_name ?? ""}`.trim() || "—",
      student_number: r.student?.student_id_number,
      group: r.student?.group?.name,
      risk: r.risk_level,
      composite: Number(r.composite_score ?? 0),
      attendance: Number(r.attendance_score ?? 0),
      avg_grade: Number(r.rating_score ?? 0),
    };
  });
  return { count: rows.length, rows };
}

async function exec_list_failing_students(sb: SB, args: any) {
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  const { data, error } = await sb
    .from("final_results")
    .select("final_score, letter_grade, subject:subjects(name_tg, code), student:students(student_id_number, group:groups(name), profile:profiles!students_user_id_fkey(first_name, last_name))")
    .or("letter_grade.eq.F,final_score.lt.50")
    .order("final_score", { ascending: true })
    .limit(lim);
  if (error) return { error: error.message };
  const rows = (data ?? []).map((r: any) => ({
    student: `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.trim(),
    student_number: r.student?.student_id_number,
    group: r.student?.group?.name,
    subject: r.subject?.name_tg,
    subject_code: r.subject?.code,
    final_score: Number(r.final_score ?? 0),
    grade: r.letter_grade,
  }));
  return { count: rows.length, rows };
}

async function exec_faculty_performance_summary(sb: SB, args: any) {
  const groupBy = args?.group_by === "group" ? "group" : "faculty";
  // Fetch finals with joins (RLS scopes per role)
  const { data, error } = await sb
    .from("final_results")
    .select("final_score, is_passed, student:students(faculty_id, group_id, faculty:faculties(name_tg), group:groups(name))")
    .limit(2000);
  if (error) return { error: error.message };
  const buckets: Record<string, { total: number; passed: number; sum: number; label: string }> = {};
  for (const r of (data ?? []) as any[]) {
    const key = groupBy === "faculty" ? r.student?.faculty?.name_tg ?? "—" : r.student?.group?.name ?? "—";
    if (!buckets[key]) buckets[key] = { total: 0, passed: 0, sum: 0, label: key };
    buckets[key].total++;
    if (r.is_passed) buckets[key].passed++;
    buckets[key].sum += Number(r.final_score ?? 0);
  }
  const rows = Object.values(buckets).map((b) => ({
    [groupBy]: b.label,
    total_results: b.total,
    pass_rate_pct: b.total ? Math.round((b.passed / b.total) * 100) : 0,
    avg_score: b.total ? Math.round((b.sum / b.total) * 10) / 10 : 0,
  })).sort((a: any, b: any) => b.avg_score - a.avg_score);
  return { count: rows.length, rows };
}

async function exec_count_students_by_status(sb: SB) {
  const { data, error } = await sb.from("students").select("status").is("deleted_at", null).limit(5000);
  if (error) return { error: error.message };
  const counts: Record<string, number> = {};
  for (const r of (data ?? []) as any[]) counts[r.status ?? "unknown"] = (counts[r.status ?? "unknown"] ?? 0) + 1;
  const rows = Object.entries(counts).map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);
  return { count: rows.length, rows };
}

const EXECUTORS: Record<string, (sb: SB, args: any) => Promise<any>> = {
  list_student_debtors: exec_list_student_debtors,
  list_at_risk_students: exec_list_at_risk_students,
  list_failing_students: exec_list_failing_students,
  faculty_performance_summary: exec_faculty_performance_summary,
  count_students_by_status: (sb, _a) => exec_count_students_by_status(sb),
};

// ───────────────────────── ROLE → ALLOWED TOOLS ─────────────────────────
const ROLE_TOOLS: Record<string, string[]> = {
  super_admin: Object.keys(EXECUTORS),
  rector: Object.keys(EXECUTORS),
  dean: ["list_student_debtors", "list_at_risk_students", "list_failing_students", "faculty_performance_summary", "count_students_by_status"],
  vice_dean: ["list_at_risk_students", "list_failing_students", "faculty_performance_summary", "count_students_by_status"],
  head_of_department: ["list_at_risk_students", "list_failing_students", "faculty_performance_summary", "count_students_by_status"],
  registrar: ["list_student_debtors", "count_students_by_status"],
  academic_council: ["faculty_performance_summary", "count_students_by_status"],
  curator: ["list_at_risk_students", "list_failing_students"],
  teacher: ["list_failing_students"],
};

function detectLanguage(text: string): "tg" | "ru" | "en" {
  if (/[ҳқғҷӣӯ]/.test(text.toLowerCase())) return "tg";
  if (/[а-яё]/.test(text.toLowerCase())) return "ru";
  return "en";
}

const SYSTEM_PROMPT = (lang: string, role: string, tools: string[]) => `You are an AI assistant for the SMART UMS university management system at DDHBST.
You speak ${lang === "tg" ? "Tajik (тоҷикӣ)" : lang === "ru" ? "Russian (русский)" : "English"} and respond in that language.
The current user has role: ${role}.
You have these tools available: ${tools.join(", ")}.
Use a tool whenever the user asks about: debtors, at-risk students, failing students, performance, statistics. Never make up data — only report what tools return.
After receiving tool results, present them concisely as a markdown table or bullet list. Mention the row count.

CRITICAL — FILE EXPORTS:
- You CANNOT generate, attach, or upload files yourself.
- NEVER output fake links like "sandbox:/mnt/data/...", "[file.pdf](...)", or any URL pointing to a file.
- If the user asks for PDF/Excel/CSV/download/файл/скачат/PDF созед/файл созед/выгрузить — DO NOT invent a link.
- Instead, run the relevant tool to fetch the data, then say (in the user's language):
  ${lang === "tg"
    ? "«Маълумот тайёр аст. Барои зеркашӣ тугмаҳои **CSV** ё **PDF**-ро дар поёни ҷадвал пахш кунед.»"
    : lang === "ru"
    ? "«Данные готовы. Для скачивания нажмите кнопку **CSV** или **PDF** под таблицей.»"
    : "«Data is ready. Click the **CSV** or **PDF** button below the table to download.»"}
- The frontend automatically renders CSV/PDF download buttons next to every tool result. Trust that mechanism.

If the user asks for something outside your role's permissions or tools, politely explain you cannot access that data.`;

async function chatWithLLM(messages: any[], tools: any[]) {
  if (GROQ_API_KEY) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages,
          tools,
          tool_choice: "auto",
          temperature: 0.2,
          max_tokens: 2048,
        }),
      });
      if (r.ok) return await r.json();
      console.warn("GROQ failed", r.status, await r.text());
    } catch (e) { console.warn("GROQ error", e); }
  }
  if (LOVABLE_API_KEY) {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages, tools, tool_choice: "auto", temperature: 0.2,
      }),
    });
    if (!r.ok) throw new Error(`Lovable AI failed: ${r.status} ${await r.text()}`);
    return await r.json();
  }
  throw new Error("No AI provider configured");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: ud, error: ae } = await userClient.auth.getUser();
    if (ae || !ud?.user?.id) return json({ error: "Unauthorized" }, 401);

    const { question, history } = await req.json() as {
      question: string; history?: { role: "user" | "assistant"; content: string }[];
    };
    if (!question?.trim()) return json({ error: "question required" }, 400);

    // Determine primary role (highest-priority among user's roles)
    const { data: roles } = await userClient.from("user_roles").select("role").is("revoked_at", null).eq("user_id", ud.user.id);
    const userRoles = (roles ?? []).map((r: any) => r.role);
    const ROLE_PRIORITY = ["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar", "academic_council", "curator", "teacher"];
    const primaryRole = ROLE_PRIORITY.find((r) => userRoles.includes(r)) ?? userRoles[0] ?? "student";

    const allowed = ROLE_TOOLS[primaryRole] ?? [];
    if (allowed.length === 0) {
      return json({
        answer: "Шумо ба AI Assistant дастрасӣ надоред. Танҳо нақшҳои идоракунӣ метавонанд истифода кунанд.",
        tool_calls: [],
      });
    }
    const filteredTools = TOOLS.filter((t) => allowed.includes(t.function.name));
    const lang = detectLanguage(question);

    const messages: any[] = [
      { role: "system", content: SYSTEM_PROMPT(lang, primaryRole, allowed) },
      ...(history ?? []).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    // First LLM call
    let llmResp = await chatWithLLM(messages, filteredTools);
    const toolCallsLog: any[] = [];

    // Up to 3 tool-call rounds
    for (let round = 0; round < 3; round++) {
      const choice = llmResp.choices?.[0]?.message;
      if (!choice) break;
      messages.push(choice);
      const calls = choice.tool_calls;
      if (!calls || calls.length === 0) break;

      for (const call of calls) {
        const fnName = call.function?.name;
        if (!allowed.includes(fnName)) {
          messages.push({
            role: "tool", tool_call_id: call.id, name: fnName,
            content: JSON.stringify({ error: "Not authorized for your role" }),
          });
          continue;
        }
        let parsedArgs: any = {};
        try { parsedArgs = JSON.parse(call.function?.arguments ?? "{}"); } catch {}
        const exec = EXECUTORS[fnName];
        let result: any;
        try { result = await exec(userClient, parsedArgs); }
        catch (e: any) { result = { error: e.message }; }
        toolCallsLog.push({ name: fnName, args: parsedArgs, result });
        messages.push({
          role: "tool", tool_call_id: call.id, name: fnName,
          content: JSON.stringify(result).slice(0, 12000),
        });
      }
      // Next LLM call to summarize tool output
      llmResp = await chatWithLLM(messages, filteredTools);
    }

    const finalAnswer = llmResp.choices?.[0]?.message?.content ?? "";
    return json({
      answer: finalAnswer,
      tool_calls: toolCallsLog,
      role: primaryRole,
      language: lang,
    });
  } catch (e: any) {
    console.error("ai-assistant error:", e);
    return json({ error: e.message ?? "Server error" }, 500);
  }
});
