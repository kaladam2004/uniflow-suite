// SMART UMS — Role-aware AI Assistant (production)
// ─────────────────────────────────────────────────
// Security model:
//  • JWT validated; user identity comes from auth, never from the request body.
//  • All DB reads use a userClient (anon key + user JWT) so Postgres RLS enforces
//    every row. The LLM cannot bypass RLS even if it asks to.
//  • Tools are gated per role; the LLM sees only tools allowed for its role.
//  • If a tool returns no rows because RLS hid them, we tell the user
//    "Шумо ба ин маълумот дастрасӣ надоред" — never leak existence.
//
// Provider: Lovable AI Gateway (google/gemini-2.5-flash) with OpenAI-compatible
// tool-calling format. Up to 4 tool rounds.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";

type SB = ReturnType<typeof createClient>;
type AppRole =
  | "super_admin" | "rector" | "academic_council" | "dean" | "vice_dean"
  | "head_of_department" | "registrar" | "exam_manager" | "test_center_admin"
  | "dormitory_manager" | "librarian" | "curator" | "teacher" | "parent" | "student";

const ROLE_PRIORITY: AppRole[] = [
  "super_admin", "rector", "academic_council", "dean", "vice_dean",
  "head_of_department", "registrar", "exam_manager", "test_center_admin",
  "dormitory_manager", "librarian", "curator", "teacher", "parent", "student",
];

const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: "Маъмури олӣ", rector: "Ректор", academic_council: "Шӯрои илмӣ",
  dean: "Декан", vice_dean: "Муовини декан", head_of_department: "Мудири кафедра",
  registrar: "Раёсати таълим", exam_manager: "Имтиҳонот", test_center_admin: "Маркази тестӣ",
  dormitory_manager: "Хобгоҳ", librarian: "Китобдор", curator: "Куратор",
  teacher: "Муаллим", parent: "Падару модар", student: "Донишҷӯ",
};

// ───────────────────────── TOOL DEFINITIONS ─────────────────────────
const T = (name: string, description: string, properties: Record<string, any> = {}, required: string[] = []) => ({
  type: "function",
  function: {
    name, description,
    parameters: { type: "object", properties, required },
  },
});

const TOOLS = [
  // ── For everyone (own scope) ──
  T("get_my_schedule", "Get the current user's class schedule for the current semester (or a date range). For students/teachers/curators.", {
    from: { type: "string", description: "ISO date YYYY-MM-DD (optional)" },
    to: { type: "string", description: "ISO date YYYY-MM-DD (optional)" },
  }),
  T("get_my_homework", "List homework / assignments visible to the user. Students see their own; teachers see what they assigned.", {
    status: { type: "string", enum: ["all", "pending", "submitted", "graded"], default: "all" },
  }),
  T("get_my_exams", "Upcoming and recent exams visible to the user.", {
    upcoming_only: { type: "boolean", default: true },
  }),
  T("get_my_grades", "Final results / ratings visible to the current user (own / child / scope).", {
    semester_id: { type: "string" },
  }),

  // ── Teacher / curator scoped ──
  T("get_attendance_summary",
    "Attendance summary for a student or for a whole group, scoped by RLS.",
    {
      student_id: { type: "string", description: "students.id (optional, choose one of the two)" },
      group_id: { type: "string", description: "groups.id (optional)" },
      from: { type: "string" }, to: { type: "string" },
    }),
  T("get_group_journal",
    "Journal data (lessons + topics + attendance) for a group/subject in a month. Teacher: own loads. Curator: own group. Dean/HOD: scope.",
    {
      group_id: { type: "string" },
      subject_id: { type: "string" },
      month: { type: "string", description: "YYYY-MM (defaults to current month)" },
    }, ["group_id", "subject_id"]),
  T("get_group_analytics",
    "Group performance analytics: avg grade, pass rate, attendance %, students-at-risk count.",
    { group_id: { type: "string" } }, ["group_id"]),
  T("get_risk_students",
    "Students flagged as at-risk (medium/high/critical), scoped by RLS.",
    {
      group_id: { type: "string" },
      level: { type: "string", enum: ["medium", "high", "critical"], default: "high" },
      limit: { type: "integer", default: 50 },
    }),
  T("get_student_profile",
    "Full profile + academic standing for a single student (gated by user_can_view_student).",
    { student_id: { type: "string" } }, ["student_id"]),

  // ── Leadership analytics ──
  T("list_failing_students",
    "Students with failing finals (grade F or score < 50), scoped by role.",
    { limit: { type: "integer", default: 50 } }),
  T("faculty_performance_summary",
    "Pass-rate / average score grouped by faculty or group, scoped by role.",
    { group_by: { type: "string", enum: ["faculty", "group"], default: "faculty" } }),
  T("count_students_by_status",
    "Counts of students by status (active/expelled/graduated/leave/transferred), scoped by role.", {}),

  // ── Finance / debt (registrar / rector / dean / dorm) ──
  T("list_student_debtors",
    "Students with positive balance on tuition contracts, scoped by role.",
    { min_balance: { type: "number", default: 1 }, limit: { type: "integer", default: 50 } }),

  // ── Library / dorm ──
  T("get_library_loans",
    "Active book loans. Student: own. Librarian: all.",
    { reader_id: { type: "string" } }),
  T("get_dorm_status",
    "Dormitory allocation status. Student: own. Dorm manager: all (with optional filters).", {}),

  // ── Exam ops ──
  T("get_exam_schedule",
    "Upcoming exam schedule, scoped by role.",
    { group_id: { type: "string" }, semester_id: { type: "string" } }),
];

// ───────────────────────── ROLE → ALLOWED TOOLS ─────────────────────────
const ALL_NAMES = TOOLS.map((t) => t.function.name);
const PERSONAL = ["get_my_schedule", "get_my_homework", "get_my_exams", "get_my_grades"];

const ROLE_TOOLS: Record<AppRole, string[]> = {
  super_admin: ALL_NAMES,
  rector: ALL_NAMES,
  academic_council: [
    "get_group_journal", "get_group_analytics", "get_risk_students",
    "list_failing_students", "faculty_performance_summary",
    "count_students_by_status", "get_exam_schedule",
  ],
  dean: [
    ...PERSONAL, "get_attendance_summary", "get_group_journal", "get_group_analytics",
    "get_risk_students", "get_student_profile", "list_failing_students",
    "faculty_performance_summary", "count_students_by_status",
    "list_student_debtors", "get_exam_schedule",
  ],
  vice_dean: [
    ...PERSONAL, "get_attendance_summary", "get_group_journal", "get_group_analytics",
    "get_risk_students", "get_student_profile", "list_failing_students",
    "faculty_performance_summary", "count_students_by_status", "get_exam_schedule",
  ],
  head_of_department: [
    ...PERSONAL, "get_attendance_summary", "get_group_journal", "get_group_analytics",
    "get_risk_students", "get_student_profile", "list_failing_students",
    "faculty_performance_summary", "count_students_by_status", "get_exam_schedule",
  ],
  registrar: [
    "list_student_debtors", "count_students_by_status",
    "list_failing_students", "get_student_profile", "get_exam_schedule",
  ],
  exam_manager: [
    "get_exam_schedule", "list_failing_students",
    "faculty_performance_summary", "count_students_by_status",
  ],
  test_center_admin: ["get_exam_schedule", "count_students_by_status"],
  dormitory_manager: ["get_dorm_status", "list_student_debtors"],
  librarian: ["get_library_loans"],
  curator: [
    ...PERSONAL, "get_attendance_summary", "get_group_journal", "get_group_analytics",
    "get_risk_students", "get_student_profile", "list_failing_students",
  ],
  teacher: [
    ...PERSONAL, "get_attendance_summary", "get_group_journal",
    "get_student_profile", "list_failing_students",
  ],
  parent: [...PERSONAL, "get_student_profile", "get_attendance_summary"],
  student: [...PERSONAL, "get_library_loans", "get_dorm_status"],
};

// ───────────────────────── HELPERS ─────────────────────────
function ymdRange(monthStr?: string): { first: string; last: string } {
  const d = monthStr && /^\d{4}-\d{2}$/.test(monthStr)
    ? new Date(`${monthStr}-01T00:00:00Z`)
    : new Date();
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { first: fmt(first), last: fmt(last) };
}

const NO_ACCESS = { error: "no_access", message: "Шумо ба ин маълумот дастрасӣ надоред." };
const empty = (label = "results") => ({ count: 0, rows: [], note: `Ягон ${label} ёфт нашуд.` });

async function currentSemester(sb: SB): Promise<string | null> {
  const { data } = await sb.from("semesters").select("id").eq("is_current", true).maybeSingle();
  return (data as any)?.id ?? null;
}

async function studentIdsForUser(sb: SB, userId: string): Promise<string[]> {
  // Self
  const { data: own } = await sb.from("students").select("id").eq("user_id", userId);
  const ids = new Set<string>((own ?? []).map((r: any) => r.id));
  // Linked children (parents)
  const { data: parent } = await sb.from("parent_profiles").select("id").eq("user_id", userId).maybeSingle();
  if ((parent as any)?.id) {
    const { data: links } = await sb.from("parent_students").select("student_id").eq("parent_id", (parent as any).id);
    for (const l of (links ?? []) as any[]) ids.add(l.student_id);
  }
  return [...ids];
}

// ───────────────────────── TOOL EXECUTORS ─────────────────────────
async function exec_get_my_schedule(sb: SB, args: any, ctx: { userId: string; role: AppRole }) {
  const semId = await currentSemester(sb);
  if (!semId) return empty("семестр");
  // Try teacher → groups via teacher_loads first, else student → group
  const { data: tloads } = await sb.from("teacher_loads")
    .select("group_id, subject_id").eq("teacher_id", ctx.userId).is("deleted_at", null);
  if ((tloads ?? []).length) {
    const groupIds = [...new Set((tloads ?? []).map((t: any) => t.group_id))];
    const { data: lessons } = await sb.from("schedule_lessons")
      .select("id, weekday, slot_no, start_time, end_time, week_type, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(name)")
      .eq("semester_id", semId).in("group_id", groupIds).order("weekday").order("slot_no");
    return { count: (lessons ?? []).length, rows: lessons ?? [] };
  }
  const { data: stu } = await sb.from("students").select("group_id").eq("user_id", ctx.userId).maybeSingle();
  const groupId = (stu as any)?.group_id;
  if (!groupId) return empty("дарс");
  const { data: lessons } = await sb.from("schedule_lessons")
    .select("id, weekday, slot_no, start_time, end_time, week_type, subject:subjects(name_tg, code), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name), classroom:classrooms(name)")
    .eq("semester_id", semId).eq("group_id", groupId).order("weekday").order("slot_no");
  return { count: (lessons ?? []).length, rows: lessons ?? [] };
}

async function exec_get_my_homework(sb: SB, args: any, ctx: { userId: string; role: AppRole }) {
  if (ctx.role === "teacher") {
    const { data, error } = await sb.from("homework")
      .select("id, title, due_date, subject:subjects(name_tg), group:groups(name)")
      .eq("teacher_id", ctx.userId).order("due_date", { ascending: false }).limit(100);
    if (error) return { error: error.message };
    return { count: (data ?? []).length, rows: data ?? [] };
  }
  const sids = await studentIdsForUser(sb, ctx.userId);
  if (!sids.length) return empty("вазифаи хонагӣ");
  const { data, error } = await sb.from("homework_submissions")
    .select("id, status, score, submitted_at, homework:homework(title, due_date, subject:subjects(name_tg))")
    .in("student_id", sids).order("submitted_at", { ascending: false }).limit(100);
  if (error) return { error: error.message };
  let rows: any[] = data ?? [];
  if (args?.status && args.status !== "all") rows = rows.filter((r: any) => r.status === args.status);
  return { count: rows.length, rows };
}

async function exec_get_my_exams(sb: SB, args: any, ctx: { userId: string; role: AppRole }) {
  const upcoming = args?.upcoming_only !== false;
  let q = sb.from("exams").select("id, exam_date, session, status, subject:subjects(name_tg, code), group:groups(name)").order("exam_date", { ascending: true }).limit(50);
  if (upcoming) q = q.gte("exam_date", new Date().toISOString().slice(0, 10));
  const { data, error } = await q;
  if (error) return { error: error.message };
  return { count: (data ?? []).length, rows: data ?? [] };
}

async function exec_get_my_grades(sb: SB, args: any, ctx: { userId: string; role: AppRole }) {
  const sids = await studentIdsForUser(sb, ctx.userId);
  if (!sids.length) return NO_ACCESS;
  let q = sb.from("final_results")
    .select("final_score, letter_grade, verbal_label, is_passed, subject:subjects(name_tg, code), semester:semesters(name)")
    .in("student_id", sids).order("computed_at", { ascending: false }).limit(100);
  if (args?.semester_id) q = q.eq("semester_id", args.semester_id);
  const { data, error } = await q;
  if (error) return { error: error.message };
  return { count: (data ?? []).length, rows: data ?? [] };
}

async function exec_get_attendance_summary(sb: SB, args: any) {
  let q = sb.from("attendance").select("status, student_id");
  if (args?.student_id) q = q.eq("student_id", args.student_id);
  if (args?.group_id) {
    const { data: gs } = await sb.from("students").select("id").eq("group_id", args.group_id);
    const ids = (gs ?? []).map((r: any) => r.id);
    if (!ids.length) return NO_ACCESS;
    q = q.in("student_id", ids);
  }
  const { data, error } = await q.limit(5000);
  if (error) return { error: error.message };
  const rows = data ?? [];
  if (!rows.length) return NO_ACCESS;
  const tally: Record<string, number> = {};
  for (const r of rows as any[]) tally[r.status ?? "?"] = (tally[r.status ?? "?"] ?? 0) + 1;
  const total = rows.length;
  const present = (tally["present"] ?? 0) + (tally["late"] ?? 0);
  return {
    total_records: total,
    by_status: tally,
    attendance_pct: Math.round((present / total) * 100),
  };
}

async function exec_get_group_journal(sb: SB, args: any) {
  const { first, last } = ymdRange(args?.month);
  const { data: lessons, error: le } = await sb.from("lesson_instances")
    .select("id, lesson_date, topic, schedule_lesson:schedule_lessons!inner(group_id, subject_id)")
    .eq("schedule_lesson.group_id", args.group_id)
    .eq("schedule_lesson.subject_id", args.subject_id)
    .gte("lesson_date", first).lte("lesson_date", last).order("lesson_date");
  if (le) return { error: le.message };
  if (!(lessons ?? []).length) return NO_ACCESS;
  const lessonIds = (lessons ?? []).map((l: any) => l.id);
  const { data: att } = await sb.from("attendance").select("status, lesson_instance_id").in("lesson_instance_id", lessonIds);
  const tally: Record<string, number> = {};
  for (const a of (att ?? []) as any[]) tally[a.status ?? "?"] = (tally[a.status ?? "?"] ?? 0) + 1;
  return {
    month: args?.month ?? new Date().toISOString().slice(0, 7),
    lessons_count: (lessons ?? []).length,
    topics: (lessons ?? []).map((l: any) => ({ date: l.lesson_date, topic: l.topic })),
    attendance_summary: tally,
  };
}

async function exec_get_group_analytics(sb: SB, args: any) {
  const { data: students } = await sb.from("students").select("id").eq("group_id", args.group_id).is("deleted_at", null);
  const sids = (students ?? []).map((r: any) => r.id);
  if (!sids.length) return NO_ACCESS;
  const [finals, risks, att] = await Promise.all([
    sb.from("final_results").select("final_score, is_passed").in("student_id", sids),
    sb.from("risk_scores").select("risk_level").in("student_id", sids),
    sb.from("attendance").select("status").in("student_id", sids).limit(10000),
  ]);
  const fr = (finals.data ?? []) as any[];
  const passed = fr.filter((r) => r.is_passed).length;
  const avg = fr.length ? fr.reduce((s, r) => s + Number(r.final_score ?? 0), 0) / fr.length : 0;
  const riskCounts: Record<string, number> = {};
  for (const r of (risks.data ?? []) as any[]) riskCounts[r.risk_level ?? "?"] = (riskCounts[r.risk_level ?? "?"] ?? 0) + 1;
  const ar = (att.data ?? []) as any[];
  const present = ar.filter((r) => r.status === "present" || r.status === "late").length;
  return {
    students: sids.length,
    avg_final_score: Math.round(avg * 10) / 10,
    pass_rate_pct: fr.length ? Math.round((passed / fr.length) * 100) : 0,
    attendance_pct: ar.length ? Math.round((present / ar.length) * 100) : null,
    risk_distribution: riskCounts,
  };
}

async function exec_get_risk_students(sb: SB, args: any) {
  const level = (args?.level ?? "high") as string;
  const levels = level === "medium" ? ["medium", "high", "critical"]
    : level === "high" ? ["high", "critical"] : ["critical"];
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  let q = sb.from("risk_scores")
    .select("risk_level, composite_score, attendance_score, rating_score, student:students!inner(id, student_id_number, group_id, user_id, group:groups(name))")
    .in("risk_level", levels).order("composite_score", { ascending: true }).limit(lim);
  if (args?.group_id) q = q.eq("student.group_id", args.group_id);
  const { data, error } = await q;
  if (error) return { error: error.message };
  const rows = data ?? [];
  if (!rows.length) return empty("донишҷӯи зери хатар");
  const userIds = [...new Set(rows.map((r: any) => r.student?.user_id).filter(Boolean))];
  const profMap = new Map<string, any>();
  if (userIds.length) {
    const { data: profs } = await sb.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
    for (const p of (profs ?? []) as any[]) profMap.set(p.user_id, p);
  }
  return {
    count: rows.length,
    rows: rows.map((r: any) => {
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
    }),
  };
}

async function exec_get_student_profile(sb: SB, args: any) {
  const { data: stu, error } = await sb.from("students")
    .select("id, student_id_number, status, course, group:groups(name), faculty:faculties(name_tg), user_id")
    .eq("id", args.student_id).maybeSingle();
  if (error) return { error: error.message };
  if (!stu) return NO_ACCESS;
  const userId = (stu as any).user_id;
  const [{ data: prof }, { data: finals }, { data: risk }] = await Promise.all([
    userId ? sb.from("profiles").select("first_name, last_name, middle_name, email, phone").eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("final_results").select("final_score, letter_grade, is_passed, subject:subjects(name_tg)").eq("student_id", args.student_id).order("computed_at", { ascending: false }).limit(20),
    sb.from("risk_scores").select("risk_level, composite_score, attendance_score, rating_score").eq("student_id", args.student_id).order("computed_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return {
    profile: { ...(prof ?? {}), ...stu },
    recent_grades: finals ?? [],
    risk: risk ?? null,
  };
}

async function exec_list_failing_students(sb: SB, args: any) {
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  const { data, error } = await sb.from("final_results")
    .select("final_score, letter_grade, subject:subjects(name_tg, code), student:students(student_id_number, user_id, group:groups(name))")
    .or("letter_grade.eq.F,final_score.lt.50")
    .order("final_score", { ascending: true }).limit(lim);
  if (error) return { error: error.message };
  const rows = data ?? [];
  if (!rows.length) return empty("донишҷӯи нокомил");
  const userIds = [...new Set(rows.map((r: any) => r.student?.user_id).filter(Boolean))];
  const profMap = new Map<string, any>();
  if (userIds.length) {
    const { data: profs } = await sb.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
    for (const p of (profs ?? []) as any[]) profMap.set(p.user_id, p);
  }
  return {
    count: rows.length,
    rows: rows.map((r: any) => {
      const p = profMap.get(r.student?.user_id);
      return {
        student: `${p?.last_name ?? ""} ${p?.first_name ?? ""}`.trim() || "—",
        student_number: r.student?.student_id_number,
        group: r.student?.group?.name,
        subject: r.subject?.name_tg,
        score: Number(r.final_score ?? 0),
        grade: r.letter_grade,
      };
    }),
  };
}

async function exec_faculty_performance_summary(sb: SB, args: any) {
  const groupBy = args?.group_by === "group" ? "group" : "faculty";
  const { data, error } = await sb.from("final_results")
    .select("final_score, is_passed, student:students(faculty:faculties(name_tg), group:groups(name))")
    .limit(3000);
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
    total: b.total,
    pass_rate_pct: b.total ? Math.round((b.passed / b.total) * 100) : 0,
    avg_score: b.total ? Math.round((b.sum / b.total) * 10) / 10 : 0,
  })).sort((a: any, b: any) => b.avg_score - a.avg_score);
  return { count: rows.length, rows };
}

async function exec_count_students_by_status(sb: SB) {
  const { data, error } = await sb.from("students").select("status").is("deleted_at", null).limit(10000);
  if (error) return { error: error.message };
  const counts: Record<string, number> = {};
  for (const r of (data ?? []) as any[]) counts[r.status ?? "?"] = (counts[r.status ?? "?"] ?? 0) + 1;
  return { count: Object.keys(counts).length, rows: Object.entries(counts).map(([status, count]) => ({ status, count })) };
}

async function exec_list_student_debtors(sb: SB, args: any) {
  const min = Math.max(1, Number(args?.min_balance ?? 1));
  const lim = Math.min(200, Math.max(1, Number(args?.limit ?? 50)));
  const { data, error } = await sb.from("student_contracts")
    .select("balance_amount, contract_number, status, student:students(student_id_number, user_id, group:groups(name))")
    .gte("balance_amount", min).order("balance_amount", { ascending: false }).limit(lim);
  if (error) return { error: error.message };
  const rows = data ?? [];
  if (!rows.length) return empty("қарздор");
  const userIds = [...new Set(rows.map((r: any) => r.student?.user_id).filter(Boolean))];
  const profMap = new Map<string, any>();
  if (userIds.length) {
    const { data: profs } = await sb.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
    for (const p of (profs ?? []) as any[]) profMap.set(p.user_id, p);
  }
  return {
    count: rows.length,
    rows: rows.map((r: any) => {
      const p = profMap.get(r.student?.user_id);
      return {
        student: `${p?.last_name ?? ""} ${p?.first_name ?? ""}`.trim() || "—",
        student_number: r.student?.student_id_number,
        group: r.student?.group?.name,
        contract: r.contract_number,
        balance: Number(r.balance_amount ?? 0),
      };
    }),
  };
}

async function exec_get_library_loans(sb: SB, args: any, ctx: { userId: string; role: AppRole }) {
  let q = sb.from("book_loans").select("id, status, loan_date, due_date, returned_at, book:books(title, author), reader_id").order("loan_date", { ascending: false }).limit(100);
  if (ctx.role === "student" || args?.reader_id) {
    q = q.eq("reader_id", args?.reader_id ?? ctx.userId);
  }
  const { data, error } = await q;
  if (error) return { error: error.message };
  return { count: (data ?? []).length, rows: data ?? [] };
}

async function exec_get_dorm_status(sb: SB, _args: any, ctx: { userId: string; role: AppRole }) {
  if (ctx.role === "student") {
    const { data: stu } = await sb.from("students").select("id").eq("user_id", ctx.userId).maybeSingle();
    if (!(stu as any)?.id) return NO_ACCESS;
    const { data, error } = await sb.from("dorm_allocations")
      .select("is_active, start_date, end_date, bed:dorm_beds(bed_no, room:dorm_rooms(room_no, dormitory:dormitories(name)))")
      .eq("student_id", (stu as any).id).order("start_date", { ascending: false });
    if (error) return { error: error.message };
    return { count: (data ?? []).length, rows: data ?? [] };
  }
  const { data, error } = await sb.from("dorm_allocations")
    .select("is_active, start_date, student:students(student_id_number), bed:dorm_beds(bed_no, room:dorm_rooms(room_no))")
    .eq("is_active", true).limit(200);
  if (error) return { error: error.message };
  return { count: (data ?? []).length, rows: data ?? [] };
}

async function exec_get_exam_schedule(sb: SB, args: any) {
  let q = sb.from("exams")
    .select("exam_date, session, status, subject:subjects(name_tg, code), group:groups(name)")
    .gte("exam_date", new Date().toISOString().slice(0, 10))
    .order("exam_date", { ascending: true }).limit(100);
  if (args?.group_id) q = q.eq("group_id", args.group_id);
  if (args?.semester_id) q = q.eq("semester_id", args.semester_id);
  const { data, error } = await q;
  if (error) return { error: error.message };
  return { count: (data ?? []).length, rows: data ?? [] };
}

const EXECUTORS: Record<string, (sb: SB, args: any, ctx: { userId: string; role: AppRole }) => Promise<any>> = {
  get_my_schedule: exec_get_my_schedule,
  get_my_homework: exec_get_my_homework,
  get_my_exams: exec_get_my_exams,
  get_my_grades: exec_get_my_grades,
  get_attendance_summary: (sb, a) => exec_get_attendance_summary(sb, a),
  get_group_journal: (sb, a) => exec_get_group_journal(sb, a),
  get_group_analytics: (sb, a) => exec_get_group_analytics(sb, a),
  get_risk_students: (sb, a) => exec_get_risk_students(sb, a),
  get_student_profile: (sb, a) => exec_get_student_profile(sb, a),
  list_failing_students: (sb, a) => exec_list_failing_students(sb, a),
  faculty_performance_summary: (sb, a) => exec_faculty_performance_summary(sb, a),
  count_students_by_status: (sb) => exec_count_students_by_status(sb),
  list_student_debtors: (sb, a) => exec_list_student_debtors(sb, a),
  get_library_loans: exec_get_library_loans,
  get_dorm_status: exec_get_dorm_status,
  get_exam_schedule: (sb, a) => exec_get_exam_schedule(sb, a),
};

function detectLanguage(text: string): "tg" | "ru" | "en" {
  if (/[ҳқғҷӣӯ]/.test(text.toLowerCase())) return "tg";
  if (/[а-яё]/.test(text.toLowerCase())) return "ru";
  return "en";
}

const SYSTEM_PROMPT = (lang: string, role: AppRole, allowed: string[]) => `You are SMART UMS AI, an academic assistant for the university management system.
You speak ${lang === "tg" ? "Tajik (тоҷикӣ)" : lang === "ru" ? "Russian (русский)" : "English"} and reply in that language.
The current user's role is: ${role} (${ROLE_LABEL[role] ?? role}).
You may invoke ONLY these tools: ${allowed.join(", ")}.

ABSOLUTE RULES — security boundary:
1. NEVER invent data. Only report facts returned by tools.
2. NEVER reveal data about users, groups, faculties, or departments outside this user's scope.
   The database enforces this via RLS — if a tool returns "no_access" or empty, tell the user
   "Шумо ба ин маълумот дастрасӣ надоред" (Tajik) / "У вас нет доступа к этим данным" (Russian)
   without hinting at what exists.
3. NEVER attempt to impersonate other users or pass other user IDs to tools.
4. If asked for something outside your tool list, politely refuse and say what you CAN do.
5. NEVER output fake links, file paths like "sandbox:/mnt/data/...", or pretend to attach files.

PRESENTATION:
- Use compact markdown tables or bullet lists.
- Always state row counts.
- For schedules show day-of-week, time, subject, room.
- For grades show subject + score + letter.

When the user asks open academic questions (study tips, explanations, translations), answer
directly without tools — but never invent personal/private data.`;

async function chatWithLLM(messages: any[], tools: any[]) {
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");
  const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages, tools, tool_choice: "auto", temperature: 0.2,
    }),
  });
  if (r.status === 429) throw new Error("AI rate limit. Лутфан баъдтар кӯшиш кунед.");
  if (r.status === 402) throw new Error("AI кредит тамом шуд. Маъмурро огоҳ кунед.");
  if (!r.ok) throw new Error(`AI gateway error: ${r.status} ${await r.text()}`);
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: ud, error: ae } = await userClient.auth.getUser();
    if (ae || !ud?.user?.id) return json({ error: "Unauthorized" }, 401);
    const userId = ud.user.id;

    const body = await req.json() as {
      question?: string;
      messages?: { role: "user" | "assistant"; content: string }[];
      history?: { role: "user" | "assistant"; content: string }[];
    };
    const question = body.question ?? body.messages?.[body.messages.length - 1]?.content ?? "";
    const history = body.history ?? body.messages?.slice(0, -1) ?? [];
    if (!question?.trim()) return json({ error: "question required" }, 400);

    const { data: roles } = await userClient.from("user_roles")
      .select("role").is("revoked_at", null).eq("user_id", userId);
    const userRoles = ((roles ?? []) as any[]).map((r) => r.role as AppRole);
    const primaryRole: AppRole = ROLE_PRIORITY.find((r) => userRoles.includes(r)) ?? userRoles[0] ?? "student";

    const allowed = ROLE_TOOLS[primaryRole] ?? [];
    const filteredTools = TOOLS.filter((t) => allowed.includes(t.function.name));
    const lang = detectLanguage(question);

    const messages: any[] = [
      { role: "system", content: SYSTEM_PROMPT(lang, primaryRole, allowed) },
      ...history.slice(-12).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    let resp = await chatWithLLM(messages, filteredTools);
    const toolLog: any[] = [];
    const ctx = { userId, role: primaryRole };

    for (let round = 0; round < 4; round++) {
      const choice = resp.choices?.[0]?.message;
      if (!choice) break;
      messages.push(choice);
      const calls = choice.tool_calls;
      if (!calls?.length) break;
      for (const call of calls) {
        const fnName = call.function?.name;
        if (!allowed.includes(fnName)) {
          messages.push({ role: "tool", tool_call_id: call.id, name: fnName,
            content: JSON.stringify({ error: "not_authorized", message: "Шумо ба ин дастрасӣ надоред." }) });
          continue;
        }
        let args: any = {};
        try { args = JSON.parse(call.function?.arguments ?? "{}"); } catch {}
        let result: any;
        try { result = await EXECUTORS[fnName](userClient, args, ctx); }
        catch (e: any) { result = { error: e?.message ?? "tool_error" }; }
        toolLog.push({ name: fnName, args, result });
        messages.push({
          role: "tool", tool_call_id: call.id, name: fnName,
          content: JSON.stringify(result).slice(0, 12000),
        });
      }
      resp = await chatWithLLM(messages, filteredTools);
    }

    const finalAnswer = resp.choices?.[0]?.message?.content ?? "";
    return json({
      answer: finalAnswer,
      reply: finalAnswer, // back-compat for callers expecting `reply`
      tool_calls: toolLog,
      role: primaryRole,
      role_label: ROLE_LABEL[primaryRole],
      language: lang,
    });
  } catch (e: any) {
    console.error("ai-assistant error:", e);
    return json({ error: e?.message ?? "Server error" }, 500);
  }
});
