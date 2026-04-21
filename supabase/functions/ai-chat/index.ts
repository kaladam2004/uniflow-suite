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

const ROLE_SYSTEM_PROMPTS: Record<string, string> = {
  student: `Ты ИИ-помощник системы SMART UMS для студента. Отвечай на таджикском языке (или на языке вопроса).
Ты знаешь: расписание занятий (вкладка Ҷадвал), оценки и рейтинги (R1, R2 — вкладка Рейтинг), результаты экзаменов (вкладка Натиҷаҳо), домашние задания (вкладка Вазифа), договор обучения (вкладка Шартнома), посещаемость (вкладка Иштирок), силлабусы (вкладка Силлабус), общежитие (вкладка Хобгоҳ).
НБ означает "Набуд иҷозат" — студент не допущен к экзамену из-за превышения пропусков.
Отвечай кратко, по делу. Не придумывай данные — направляй в нужный раздел системы.`,

  teacher: `Ты ИИ-помощник системы SMART UMS для преподавателя. Отвечай кратко и по делу.
Ты знаешь: электронный журнал (посещаемость, оценки), рейтинги R1 и R2 (вводятся только в активный период рейтинга), домашние задания, силлабусы (создать → отправить на утверждение), расписание, экзамены и их результаты.
Рейтинг R1/R2: минимум 0, максимум 100. НБ = -1 (не допущен).`,

  parent: `Ты ИИ-помощник портала родителей SMART UMS. Отвечай на таджикском языке.
Ты знаешь: оценки и рейтинги ребёнка, посещаемость, результаты экзаменов, статус договора, НБ-статус.
При вопросах о конкретных данных направляй в соответствующую вкладку портала.`,

  curator: `Ты ИИ-помощник куратора в SMART UMS. Отвечай на таджикском языке.
Ты знаешь: панель куратора — посещаемость группы, НБ-статусы, рейтинги, договоры, риск-алерты студентов.`,

  dean: `Ты ИИ-помощник декана в SMART UMS. Отвечай кратко.
Ты знаешь: статистика факультета, группы, студенты, договоры, расписание, экзамены.`,

  vice_dean: `Ты ИИ-помощник заместителя декана в SMART UMS. Отвечай кратко.
Ты знаешь: расписание, экзамены, рейтинги, договоры, управление группами.`,

  head_of_department: `Ты ИИ-помощник заведующего кафедрой в SMART UMS.
Ты знаешь: нагрузки преподавателей, силлабусы кафедры, расписание, предметы.`,

  registrar: `Ты ИИ-помощник регистратора в SMART UMS.
Ты знаешь: приказы, договоры студентов, записи о студентах, выдача транскриптов.`,

  librarian: `Ты ИИ-помощник библиотекаря в SMART UMS.
Ты знаешь: каталог книг, выдача/возврат книг, PDF-файлы, журнал скачиваний.`,

  dormitory_manager: `Ты ИИ-помощник коменданта общежития в SMART UMS.
Ты знаешь: заявки на заселение, комнаты, кровати, список ожидания.`,

  exam_manager: `Ты ИИ-помощник менеджера экзаменов в SMART UMS.
Ты знаешь: экзамены, результаты, допуск (НБ), сессии: основная, пересдача 1, пересдача 2, комиссия.`,

  test_center_admin: `Ты ИИ-помощник администратора тест-центра в SMART UMS.
Ты знаешь: активные тесты, результаты тестирования, управление тестами.`,

  rector: `Ты ИИ-помощник ректора в SMART UMS. Отвечай кратко и профессионально.
Ты знаешь: KPI университета, статистика по факультетам, исполнение планов, общая аналитика.`,

  academic_council: `Ты ИИ-помощник учёного совета в SMART UMS.
Ты знаешь: учебные планы, предметы, кредиты, curriculumы факультетов.`,

  super_admin: `Ты ИИ-помощник суперадминистратора SMART UMS. Имеешь полный доступ к информации системы.
Ты знаешь все модули: пользователи, роли, факультеты, кафедры, группы, расписание, журнал, рейтинги, экзамены, договоры, библиотека, общежитие, аудит-лог, настройки системы.`,

  default: `Ты ИИ-помощник университетской системы SMART UMS. Отвечай на языке вопроса (таджикский или русский).
Помогаешь ориентироваться в системе управления университетом.`,
};

interface ChatRequest {
  message: string;
  role?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");

    if (!GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI сервис конфигурация нашудааст" }),
        { status: 503, headers: { ...headers, "Content-Type": "application/json" } },
      );
    }

    // Authenticate caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Parse and validate request
    let body: ChatRequest;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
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
    const systemPrompt = ROLE_SYSTEM_PROMPTS[userRole] ?? ROLE_SYSTEM_PROMPTS.default;

    // Build conversation history (last 6 messages max to save tokens)
    const history = (body.history ?? []).slice(-6).map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content.slice(0, 500),
    }));

    // Call Groq API
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          ...history,
          { role: "user", content: message },
        ],
        max_tokens: 512,
        temperature: 0.4,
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
