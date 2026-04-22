import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const ALLOWED_ORIGINS = [
  Deno.env.get("FRONTEND_URL") ?? "http://localhost:5173",
  "http://localhost:5173",
  "http://localhost:8080",
];

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

// ── Role-specific DB context fetchers ──────────────────────────────────────
async function fetchStudentContext(sb: any, userId: string): Promise<string> {
  try {
    const { data: std } = await sb
      .from("students")
      .select("id, student_id_number, course, group:groups(name, code), faculty:faculties(name_tg)")
      .eq("user_id", userId)
      .maybeSingle();
    if (!std) return "";

    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    const weekday = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][new Date().getDay()];

    const [hwRes, contractRes, ratingRes, schedRes] = await Promise.all([
      sb.from("homework_assignments")
        .select("title, due_date, subject:subjects(name_tg)")
        .eq("group_id", std.group?.code ? undefined : undefined) // filtered below via status
        .eq("status", "published")
        .gte("due_date", today)
        .order("due_date")
        .limit(5),
      sb.from("student_contracts")
        .select("status, amount, paid_amount, balance_amount, currency, contract_number")
        .eq("student_id", std.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      sb.from("ratings")
        .select("score, kind, subject:subjects(name_tg)")
        .eq("student_id", std.id)
        .order("created_at", { ascending: false })
        .limit(10),
      sb.from("schedule_lessons")
        .select("subject:subjects(name_tg), time_slot:time_slots(slot_number,start_time,end_time), lesson_kind, classroom:classrooms(building,number)")
        .eq("group_id", std.group ? (await sb.from("students").select("group_id").eq("id", std.id).maybeSingle()).data?.group_id : "")
        .eq("weekday", weekday)
        .order("time_slot_id")
        .limit(8),
    ]);

    const lines: string[] = [
      `=== МАЪЛУМОТИ ДОНИШҶӮ ===`,
      `Ном: ${std.student_id_number || "—"} | Гурӯҳ: ${std.group?.name || "—"} | Факулта: ${std.faculty?.name_tg || "—"} | Курс: ${std.course || "—"}`,
    ];

    if (schedRes.data?.length) {
      lines.push(`\nЖАДВАЛИ ИМРӮЗ (${weekday}):`);
      schedRes.data.forEach((l: any) => {
        lines.push(`  ${l.time_slot?.slot_number}. ${l.time_slot?.start_time?.slice(0,5)}–${l.time_slot?.end_time?.slice(0,5)}: ${l.subject?.name_tg || "—"} (${l.lesson_kind || "—"}) ${l.classroom ? `[${l.classroom.building}-${l.classroom.number}]` : ""}`);
      });
    } else {
      lines.push(`\nИмрӯз (${weekday}) дарс нест.`);
    }

    if (contractRes.data) {
      const c = contractRes.data;
      lines.push(`\nШАРТНОМА: №${c.contract_number || "—"} | Ҳолат: ${c.status} | Маблағ: ${c.amount} ${c.currency} | Пардохт: ${c.paid_amount} ${c.currency} | Қарз: ${c.balance_amount} ${c.currency}`);
    }

    if (ratingRes.data?.length) {
      lines.push(`\nОХИРИН РЕЙТИНГҲО:`);
      ratingRes.data.slice(0, 5).forEach((r: any) => {
        lines.push(`  ${r.subject?.name_tg || "—"}: ${r.score} (${r.kind})`);
      });
    }

    if (hwRes.data?.length) {
      lines.push(`\nВАЗИФАҲОИ НАЗДИК:`);
      hwRes.data.forEach((h: any) => {
        lines.push(`  - ${h.title} (${h.subject?.name_tg || "—"}) | Мӯҳлат: ${h.due_date}`);
      });
    }

    return lines.join("\n");
  } catch (e) {
    console.error("fetchStudentContext error:", e);
    return "";
  }
}

async function fetchTeacherContext(sb: any, userId: string): Promise<string> {
  try {
    const today = new Date().toLocaleDateString("en-CA");
    const weekday = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][new Date().getDay()];

    const [schedRes, hwRes] = await Promise.all([
      sb.from("schedule_lessons")
        .select("subject:subjects(name_tg), group:groups(name), time_slot:time_slots(slot_number,start_time,end_time), lesson_kind, classroom:classrooms(building,number)")
        .eq("teacher_id", userId)
        .eq("weekday", weekday)
        .order("time_slot_id")
        .limit(8),
      sb.from("homework_assignments")
        .select("title, due_date, group:groups(name), subject:subjects(name_tg)")
        .eq("teacher_id", userId)
        .gte("due_date", today)
        .order("due_date")
        .limit(5),
    ]);

    const lines = [`=== МАЪЛУМОТИ ОМӮЗГОР ===`];

    if (schedRes.data?.length) {
      lines.push(`\nДАРСҲОИ ИМРӮЗ (${weekday}):`);
      schedRes.data.forEach((l: any) => {
        lines.push(`  ${l.time_slot?.slot_number}. ${l.time_slot?.start_time?.slice(0,5)}: ${l.subject?.name_tg || "—"} — Гурӯҳ ${l.group?.name || "—"} ${l.classroom ? `[${l.classroom.building}-${l.classroom.number}]` : ""}`);
      });
    } else {
      lines.push(`\nИмрӯз дарс нест.`);
    }

    if (hwRes.data?.length) {
      lines.push(`\nВАЗИФАҲОИ ФАЪОЛ:`);
      hwRes.data.forEach((h: any) => {
        lines.push(`  - ${h.title} (${h.subject?.name_tg}, ${h.group?.name}) | Мӯҳлат: ${h.due_date}`);
      });
    }

    return lines.join("\n");
  } catch (e) {
    console.error("fetchTeacherContext error:", e);
    return "";
  }
}

async function fetchCuratorContext(sb: any, userId: string): Promise<string> {
  try {
    const { data: loads } = await sb
      .from("curator_groups")
      .select("group:groups(id, name, code)")
      .eq("curator_id", userId)
      .is("deleted_at", null)
      .limit(10);

    if (!loads?.length) return "=== КУРАТОР: Гурӯҳи таъинношуда ===";

    const groupIds = loads.map((l: any) => l.group?.id).filter(Boolean);
    const lines = [`=== ГУРӮҲҲОИ КУРАТОР ===`];
    loads.forEach((l: any) => lines.push(`  Гурӯҳ: ${l.group?.name} (${l.group?.code})`));

    const { count: nbCount } = await sb
      .from("nb_records")
      .select("*", { count: "exact", head: true })
      .in("group_id", groupIds)
      .eq("is_nb", true);

    if (nbCount) lines.push(`\nНБ-донишҷӯён: ${nbCount} нафар`);

    return lines.join("\n");
  } catch (e) {
    return "";
  }
}

async function fetchDeanContext(sb: any, userId: string): Promise<string> {
  try {
    const { data: profile } = await sb
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    const { data: roles } = await sb
      .from("user_roles")
      .select("faculty_id")
      .eq("user_id", userId)
      .in("role", ["dean","vice_dean"])
      .is("revoked_at", null)
      .limit(1)
      .maybeSingle();

    if (!roles?.faculty_id) return "=== ДЕКАН: Факулта маълум нест ===";

    const fid = roles.faculty_id;
    const [studCount, groupCount, contractStats] = await Promise.all([
      sb.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", fid).is("deleted_at", null),
      sb.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", fid).eq("is_active", true),
      sb.from("student_contracts")
        .select("status")
        .eq("faculty_id", fid)
        .not("status", "is", null)
        .limit(500),
    ]);

    const statuses = (contractStats.data ?? []).reduce((a: any, c: any) => { a[c.status] = (a[c.status]||0)+1; return a; }, {});
    const lines = [
      `=== ОМОРҲОИ ФАКУЛТА ===`,
      `Донишҷӯён: ${studCount.count ?? "—"} нафар | Гурӯҳҳо: ${groupCount.count ?? "—"}`,
      `Шартномаҳо: тасдиқ=${statuses.verified||0}, дар интизор=${statuses.submitted||0}, рад=${statuses.rejected||0}`,
    ];
    return lines.join("\n");
  } catch (e) {
    return "";
  }
}

async function fetchParentContext(sb: any, userId: string): Promise<string> {
  try {
    const { data: pp } = await sb.from("parent_profiles").select("id").eq("user_id", userId).maybeSingle();
    if (!pp) return "=== ВОЛИДАЙН: Профил пайдо нашуд ===";

    const { data: children } = await sb
      .from("parent_students")
      .select("student:students(id, student_id_number, course, profile:profiles!students_profile_fkey(first_name,last_name), group:groups(name))")
      .eq("parent_id", pp.id);

    if (!children?.length) return "=== ВОЛИДАЙН: Фарзанд сабт нашудааст ===";

    const lines = [`=== МАЪЛУМОТИ ФАРЗАНД ===`];
    for (const ch of children) {
      const s = ch.student;
      if (!s) continue;
      lines.push(`Фарзанд: ${s.profile?.last_name} ${s.profile?.first_name} | Гурӯҳ: ${s.group?.name} | Курс: ${s.course}`);

      const attRes = await sb.from("attendance").select("status").eq("student_id", s.id);
      const att = attRes.data ?? [];
      const present = att.filter((a: any) => a.status === "present").length;
      const pct = att.length ? Math.round(present/att.length*100) : 0;
      lines.push(`  Иштирок: ${pct}% (${present}/${att.length})`);

      const ratRes = await sb.from("ratings").select("score, kind, subject:subjects(name_tg)").eq("student_id", s.id).order("created_at",{ascending:false}).limit(6);
      if (ratRes.data?.length) {
        lines.push(`  Охирин рейтингҳо:`);
        ratRes.data.forEach((r: any) => lines.push(`    ${r.subject?.name_tg}: ${r.score} (${r.kind})`));
      }
    }
    return lines.join("\n");
  } catch (e) {
    return "";
  }
}

// ── Build context by role ──────────────────────────────────────────────────
async function buildDBContext(sb: any, userId: string, role: string): Promise<string> {
  switch (role) {
    case "student":            return await fetchStudentContext(sb, userId);
    case "teacher":            return await fetchTeacherContext(sb, userId);
    case "curator":            return await fetchCuratorContext(sb, userId);
    case "dean":
    case "vice_dean":          return await fetchDeanContext(sb, userId);
    case "parent":             return await fetchParentContext(sb, userId);
    default:                   return "";
  }
}

// ── Role system prompts (language-agnostic) ────────────────────────────────
const ROLE_PROMPTS: Record<string, string> = {
  student: `Ты ИИ-ассистент Smart UMS для студента.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос (таджикский, русский, английский или другой).
Используй данные из контекста выше для точных ответов о расписании, оценках, договоре, домашних заданиях.
НБ = "Набуд иҷозат" — не допущен к экзамену из-за пропусков.
Отвечай кратко и точно. Не придумывай данные — используй только то, что есть в контексте.`,

  teacher: `Ты ИИ-ассистент Smart UMS для преподавателя.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Используй данные из контекста: расписание сегодняшних уроков, активные домашние задания.
Помогай с журналом, рейтингами R1/R2 (0-100, НБ=-1), силлабусами, экзаменами.`,

  parent: `Ты ИИ-ассистент портала родителей Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Используй данные из контекста о ребёнке: посещаемость, оценки, договор.`,

  curator: `Ты ИИ-ассистент куратора в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Используй данные из контекста о группах, НБ-статусах и академических рисках.`,

  dean: `Ты ИИ-ассистент декана в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Используй статистику факультета из контекста. Помогай с управлением группами, договорами, расписанием.`,

  vice_dean: `Ты ИИ-ассистент заместителя декана в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с расписанием, экзаменами, рейтингами, договорами.`,

  head_of_department: `Ты ИИ-ассистент заведующего кафедрой в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с нагрузками преподавателей, силлабусами кафедры, расписанием.`,

  registrar: `Ты ИИ-ассистент регистратора в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с приказами, договорами студентов, транскриптами, сабти студентов.`,

  librarian: `Ты ИИ-ассистент библиотекаря в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с каталогом книг, выдачей/возвратом, PDF-файлами.`,

  dormitory_manager: `Ты ИИ-ассистент коменданта общежития в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с заявками на заселение, комнатами, кроватями, списком ожидания.`,

  exam_manager: `Ты ИИ-ассистент менеджера экзаменов в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с управлением экзаменами, результатами, допуском (НБ), сессиями.`,

  test_center_admin: `Ты ИИ-ассистент администратора тест-центра в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с активными тестами и результатами тестирования.`,

  rector: `Ты ИИ-ассистент ректора в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с KPI университета, статистикой по факультетам, исполнением планов.`,

  academic_council: `Ты ИИ-ассистент учёного совета в Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Помогай с учебными планами, предметами, кредитами, curriculum.`,

  super_admin: `Ты ИИ-ассистент суперадминистратора Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос.
Имеешь полный доступ ко всем модулям системы.`,

  default: `Ты ИИ-ассистент университетской системы Smart UMS.
ВАЖНО: Всегда отвечай на том языке, на котором задан вопрос — таджикский, русский, английский или любой другой.
Помогай ориентироваться в системе управления университетом.`,
};

interface ChatRequest {
  message: string;
  role?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Authenticate caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Get AI configuration from database
    const adminSb = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: aiConfig, error: configError } = await adminSb
      .from('ai_config')
      .select('api_key, model_name')
      .eq('is_active', true)
      .single();

    if (configError || !aiConfig) {
      return new Response(
        JSON.stringify({ error: "AI сервис конфигурация нашудааст" }),
        { status: 503, headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    const GROQ_API_KEY = aiConfig.api_key;

    let body: ChatRequest;
    try { body = await req.json(); }
    catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const message = (body.message ?? "").trim();
    if (!message || message.length > 2000) {
      return new Response(
        JSON.stringify({ error: "Паём холӣ аст ё хеле дароз аст (макс. 2000 рамз)" }),
        { status: 400, headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    const userRole = (body.role ?? "default") as string;

    // Fetch DB context using service role (read-only, filtered by user)
    const adminSb = createClient(SUPABASE_URL, SERVICE_KEY);
    const dbContext = await buildDBContext(adminSb, user.id, userRole);

    const rolePrompt = ROLE_PROMPTS[userRole] ?? ROLE_PROMPTS.default;
    const systemPrompt = dbContext
      ? `${dbContext}\n\n${rolePrompt}`
      : rolePrompt;

    const history = (body.history ?? []).slice(-6).map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content.slice(0, 500),
    }));

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: aiConfig.model_name,
        messages: [
          { role: "system", content: systemPrompt },
          ...history,
          { role: "user", content: message },
        ],
        max_tokens: 600,
        temperature: 0.3,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      console.error("Groq API error:", groqRes.status, errText);
      return new Response(
        JSON.stringify({ error: "AI сервис дастрас нест. Дубора кӯшиш кунед." }),
        { status: 502, headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    const groqData = await groqRes.json();
    const reply = groqData.choices?.[0]?.message?.content ?? "";

    if (!reply) {
      return new Response(
        JSON.stringify({ error: "Ҷавоб дарёфт нашуд. Дубора кӯшиш кунед." }),
        { status: 502, headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ reply: reply.trim() }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("ai-chat error:", e);
    return new Response(
      JSON.stringify({ error: "Хатогии дохилӣ рӯй дод" }),
      { status: 500, headers: { ...headers, "Content-Type": "application/json" } },
    );
  }
});
