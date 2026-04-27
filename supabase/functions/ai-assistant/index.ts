// Universal AI Assistant for SMART UMS
// - Uses Lovable AI Gateway (google/gemini-3-flash-preview) with tool calling
// - Validates user JWT and resolves their roles
// - Tools query the DB through the user's RLS via the user's JWT (anon client + Authorization header)
//   so the assistant can ONLY see what the user is allowed to see.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

interface ChatMsg { role: "system" | "user" | "assistant" | "tool"; content: string; tool_calls?: any[]; tool_call_id?: string; name?: string }

const TOOLS = [
  {
    type: "function",
    function: {
      name: "list_my_groups",
      description: "Return the groups the current user is associated with (curator, dean's faculty, teacher's loads, student's group, parent's children groups).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "list_students",
      description: "List students. RLS will filter to scope.",
      parameters: { type: "object", properties: { group_id: { type: "string", description: "Optional group UUID to filter." }, limit: { type: "number" } }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_schedule",
      description: "Return the weekly schedule of lessons for a group in a semester.",
      parameters: { type: "object", properties: { group_id: { type: "string" }, semester_id: { type: "string" } }, required: ["group_id"], additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_grades",
      description: "Return final results / grades for the current user (or for a student if allowed).",
      parameters: { type: "object", properties: { student_id: { type: "string" }, semester_id: { type: "string" } }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_attendance_summary",
      description: "Return attendance percentage summary for a student or for a group (RLS filtered).",
      parameters: { type: "object", properties: { group_id: { type: "string" }, student_id: { type: "string" } }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "list_teacher_loads",
      description: "Return teacher loads for current semester (admin/dean/HoD scope).",
      parameters: { type: "object", properties: { semester_id: { type: "string" } }, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "faculty_overview",
      description: "Return high-level KPIs: total students, teachers, groups, contracts paid/pending. RLS filtered.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
];

async function runTool(name: string, args: any, userClient: any) {
  switch (name) {
    case "list_my_groups": {
      const { data, error } = await userClient.from("groups").select("id, code, name, course, faculty_id").is("deleted_at", null).limit(50);
      return error ? { error: error.message } : data;
    }
    case "list_students": {
      let q = userClient.from("students").select("id, student_id_number, group_id, course, status, gpa, profiles!inner(first_name, last_name, middle_name)").is("deleted_at", null);
      if (args?.group_id) q = q.eq("group_id", args.group_id);
      const { data, error } = await q.limit(args?.limit ?? 50);
      return error ? { error: error.message } : data;
    }
    case "get_schedule": {
      let q = userClient.from("schedule_lessons").select("weekday, lesson_kind, time_slots(slot_number,start_time,end_time), subjects(code,name_tg), classrooms(building,number), profiles!schedule_lessons_teacher_id_fkey(first_name,last_name)").eq("group_id", args.group_id);
      if (args.semester_id) q = q.eq("semester_id", args.semester_id);
      const { data, error } = await q.limit(200);
      return error ? { error: error.message } : data;
    }
    case "get_grades": {
      let q = userClient.from("final_results").select("student_id, subject_id, semester_id, final_score, letter_grade, is_passed, subjects(code,name_tg)");
      if (args?.student_id) q = q.eq("student_id", args.student_id);
      if (args?.semester_id) q = q.eq("semester_id", args.semester_id);
      const { data, error } = await q.limit(200);
      return error ? { error: error.message } : data;
    }
    case "get_attendance_summary": {
      let q = userClient.from("attendance").select("student_id, status");
      const { data, error } = await q.limit(1000);
      if (error) return { error: error.message };
      const byStudent: Record<string, { present: number; total: number }> = {};
      for (const row of data ?? []) {
        const s = byStudent[row.student_id] ??= { present: 0, total: 0 };
        s.total += 1;
        if (row.status === "present" || row.status === "late") s.present += 1;
      }
      return Object.entries(byStudent).map(([sid, v]) => ({ student_id: sid, attendance_pct: v.total ? Math.round((v.present / v.total) * 100) : null, total_lessons: v.total }));
    }
    case "list_teacher_loads": {
      let q = userClient.from("teacher_loads").select("teacher_id, group_id, subject_id, lecture_hours, seminar_hours, lab_hours, status, subjects(code,name_tg), groups(code,name)");
      if (args?.semester_id) q = q.eq("semester_id", args.semester_id);
      const { data, error } = await q.limit(200);
      return error ? { error: error.message } : data;
    }
    case "faculty_overview": {
      const [stu, tea, grp, con] = await Promise.all([
        userClient.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
        userClient.from("teacher_profiles").select("id", { count: "exact", head: true }).is("deleted_at", null),
        userClient.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
        userClient.from("student_contracts").select("status"),
      ]);
      const cs = con.data ?? [];
      return {
        students: stu.count ?? 0,
        teachers: tea.count ?? 0,
        groups: grp.count ?? 0,
        contracts_paid: cs.filter((c: any) => c.status === "paid").length,
        contracts_pending: cs.filter((c: any) => c.status !== "paid").length,
      };
    }
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing bearer token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { messages = [], system_hint } = await req.json();
    const { data: roles } = await userClient.from("user_roles").select("role").is("revoked_at", null);
    const roleNames = (roles ?? []).map((r: any) => r.role).join(", ");

    const sys = `Шумо ёрдамчии зеҳнии SMART UMS барои корбари донишгоҳ ҳастед.
Ҷавобҳо асосан бо забони тоҷикӣ. Корбари ҷорӣ нақш(ҳо)и зеринро дорад: ${roleNames || "номаълум"}.
Танҳо ба маълумоте, ки RLS иҷозат медиҳад, дастрасӣ доред — tools-ро истифода кунед барои гирифтани маълумоти воқеӣ. Ҳеҷ гоҳ маълумоти бофта надиҳед.
Дар ҷавоб формати markdown-ро истифода кунед: рӯйхатҳо, ҷадвалҳо, унвонҳо. ${system_hint ?? ""}`;

    const convo: ChatMsg[] = [{ role: "system", content: sys }, ...messages];

    // Iterative tool-calling loop
    for (let iter = 0; iter < 4; iter++) {
      const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages: convo, tools: TOOLS }),
      });
      if (r.status === 429) return new Response(JSON.stringify({ error: "Лимити дархост гузашт. Лутфан баъдтар кӯшиш кунед." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (r.status === 402) return new Response(JSON.stringify({ error: "Кредит барои AI тамом шуд. Workspace-и худро пур кунед." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (!r.ok) {
        const t = await r.text();
        return new Response(JSON.stringify({ error: "AI gateway error", detail: t }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const data = await r.json();
      const msg = data.choices?.[0]?.message;
      if (!msg) return new Response(JSON.stringify({ error: "No reply" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      if (msg.tool_calls && msg.tool_calls.length > 0) {
        convo.push(msg as any);
        for (const tc of msg.tool_calls) {
          let args: any = {};
          try { args = JSON.parse(tc.function.arguments || "{}"); } catch {}
          const result = await runTool(tc.function.name, args, userClient);
          convo.push({ role: "tool", tool_call_id: tc.id, name: tc.function.name, content: JSON.stringify(result).slice(0, 12000) });
        }
        continue;
      }

      return new Response(JSON.stringify({ reply: msg.content ?? "" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ reply: "Натавонистам ба натиҷа расам — кӯшиши тӯлонӣ." }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
