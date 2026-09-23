// Seed function: creates 14 demo users (one per role) + 10 teachers + 50 students
// Password for everyone: Smart2026
// Idempotent: skips users that already exist by email
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FACULTY_ID = "11111111-1111-1111-1111-111111111111";
const DEPT_INF = "22222222-2222-2222-2222-222222222221";
const DEPT_SYS = "22222222-2222-2222-2222-222222222222";
// Never hardcode a shared credential: the seed password comes from a secret.
const PASSWORD = Deno.env.get("SEED_USERS_PASSWORD") ?? "";

// FIQ / FFL / FTX had no dean or vice_dean at all (found during the AY
// 2026-2027 / Semester 1 readiness audit) — every other faculty-scoped
// workflow (schedule approval, scheduling_rules, syllabus approval) needs
// both roles to exist per faculty. Names below are placeholder demo
// identities (explicitly requested), not real people.
const FACULTY_FIQ = "22220000-0000-0000-0000-000000000002";
const FACULTY_FFL = "22220000-0000-0000-0000-000000000003";
const FACULTY_FTX = "22220000-0000-0000-0000-000000000004";

// Tajik names pool
const MALE_FIRST = ["Алӣ","Бахтиёр","Ваҳҳоб","Гулмурод","Далер","Ёрмаҳмад","Завқибек","Икром","Каримҷон","Лоиқ","Маҳмуд","Назар","Озод","Парвиз","Раҳим","Сафар","Тоҷиддин","Усмон","Фарҳод","Хайриддин","Шавкат","Эмомалӣ","Юсуф"];
const FEMALE_FIRST = ["Анора","Бунафша","Гулноза","Дилбар","Ёсуман","Зебо","Ирода","Камола","Лола","Малика","Нодира","Парвина","Раъно","Сайёра","Тахмина","Умеда","Фарангис","Шаҳноза","Эҳсон","Юлдуз","Зарина","Мижгона","Сабоҳат"];
const LAST_NAMES = ["Раҳимов","Ҳайдаров","Каримов","Назаров","Шарипов","Юсупов","Олимов","Сафаров","Қодиров","Эмомов","Мирзоев","Давлатов","Шукуров","Шоев","Шамсов","Раҷабов","Холов","Бобоев","Ғаниев","Қурбонов"];
const MIDDLE_FROM = ["Алиевич","Бахтиёрович","Раҳимович","Каримович","Сафарович","Шарипович","Юсупович","Назарович","Олимович","Файзович"];
const MIDDLE_FROM_F = ["Алиевна","Бахтиёровна","Раҳимовна","Каримовна","Сафаровна","Шариповна","Юсуповна","Назаровна","Олимовна","Файзовна"];

function rnd<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

interface RoleSpec {
  email: string;
  role: string;
  first: string;
  last: string;
  middle: string;
  faculty?: string | null;
  department?: string | null;
  group?: string | null;
}

const ROLE_USERS: RoleSpec[] = [
  { email: "rector@smartums.tj",            role: "rector",             first: "Эмомалӣ",   last: "Раҳмонов",   middle: "Шарипович",  faculty: null,        department: null },
  { email: "council@smartums.tj",           role: "academic_council",   first: "Парвиз",    last: "Олимов",     middle: "Каримович",  faculty: null,        department: null },
  { email: "dean@smartums.tj",              role: "dean",               first: "Бахтиёр",   last: "Ҳайдаров",   middle: "Раҳимович",  faculty: FACULTY_ID,  department: null },
  { email: "vicedean@smartums.tj",          role: "vice_dean",          first: "Далер",     last: "Каримов",    middle: "Шарипович",  faculty: FACULTY_ID,  department: null },
  { email: "hod@smartums.tj",               role: "head_of_department", first: "Раҳим",     last: "Сафаров",    middle: "Олимович",   faculty: FACULTY_ID,  department: DEPT_INF },
  { email: "registrar@smartums.tj",         role: "registrar",          first: "Тахмина",   last: "Назарова",   middle: "Каримовна",  faculty: null,        department: null },
  { email: "exam@smartums.tj",              role: "exam_manager",       first: "Усмон",     last: "Юсупов",     middle: "Бахтиёрович",faculty: null,        department: null },
  { email: "test@smartums.tj",              role: "test_center_admin",  first: "Шавкат",    last: "Шарипов",    middle: "Назарович",  faculty: null,        department: null },
  { email: "library@smartums.tj",           role: "librarian",          first: "Зебо",      last: "Раҳимова",   middle: "Сафаровна",  faculty: null,        department: null },
  { email: "dorm@smartums.tj",              role: "dormitory_manager",  first: "Назар",     last: "Холов",      middle: "Юсупович",   faculty: null,        department: null },
  { email: "curator@smartums.tj",           role: "curator",            first: "Гулноза",   last: "Қодирова",   middle: "Алиевна",    faculty: FACULTY_ID,  department: DEPT_INF, group: "99999999-9999-9999-9999-999999999904" },
  { email: "parent@smartums.tj",            role: "parent",             first: "Файзалӣ",   last: "Бобоев",     middle: "Шарипович",  faculty: null,        department: null },

  // Dean/vice_dean for the 3 faculties that had neither (see FACULTY_FIQ/FFL/FTX above)
  { email: "dean.fiq@smartums.tj",          role: "dean",               first: "Ваҳҳоб",    last: "Мирзоев",    middle: "Давлатович", faculty: FACULTY_FIQ, department: null },
  { email: "vicedean.fiq@smartums.tj",      role: "vice_dean",          first: "Гулмурод",  last: "Давлатов",   middle: "Раҳимович",  faculty: FACULTY_FIQ, department: null },
  { email: "dean.ffl@smartums.tj",          role: "dean",               first: "Тоҷиддин",  last: "Шукуров",    middle: "Алиевич",    faculty: FACULTY_FFL, department: null },
  { email: "vicedean.ffl@smartums.tj",      role: "vice_dean",          first: "Фарангис",  last: "Шоева",      middle: "Каримовна",  faculty: FACULTY_FFL, department: null },
  { email: "dean.ftx@smartums.tj",          role: "dean",               first: "Хайриддин", last: "Ғаниев",     middle: "Юсупович",   faculty: FACULTY_FTX, department: null },
  { email: "vicedean.ftx@smartums.tj",      role: "vice_dean",          first: "Юсуф",      last: "Қурбонов",   middle: "Назарович",  faculty: FACULTY_FTX, department: null },
];

const TEACHERS = [
  { email: "teacher1@smartums.tj",  first: "Каримҷон", last: "Раҳимов",  middle: "Алиевич",     spec: "Математика",      pos: "Профессор",     deg: "professor",  dept: DEPT_INF, subj: "MATH101" },
  { email: "teacher2@smartums.tj",  first: "Маҳмуд",   last: "Олимов",   middle: "Сафарович",   spec: "Физика",          pos: "Дотсент",       deg: "phd",        dept: DEPT_INF, subj: "PHYS101" },
  { email: "teacher3@smartums.tj",  first: "Сафар",    last: "Шарипов",  middle: "Каримович",   spec: "Информатика",     pos: "Дотсент",       deg: "phd",        dept: DEPT_INF, subj: "INF101" },
  { email: "teacher4@smartums.tj",  first: "Лоиқ",     last: "Юсупов",   middle: "Раҳимович",   spec: "Барномасозӣ",     pos: "Муаллими калон",deg: "master",     dept: DEPT_SYS, subj: "PROG101" },
  { email: "teacher5@smartums.tj",  first: "Малика",   last: "Эмомова",  middle: "Шариповна",   spec: "Забоншиносӣ",     pos: "Дотсент",       deg: "phd",        dept: DEPT_INF, subj: "ENG101" },
  { email: "teacher6@smartums.tj",  first: "Нодира",   last: "Каримова", middle: "Олимовна",    spec: "Адабиёт",         pos: "Профессор",     deg: "professor",  dept: DEPT_INF, subj: "TJK101" },
  { email: "teacher7@smartums.tj",  first: "Озод",     last: "Назаров",  middle: "Файзович",    spec: "Базаҳои маълумот",pos: "Дотсент",       deg: "phd",        dept: DEPT_SYS, subj: "DB201" },
  { email: "teacher8@smartums.tj",  first: "Фарҳод",   last: "Сафаров",  middle: "Алиевич",     spec: "Шабакаҳо",        pos: "Муаллими калон",deg: "master",     dept: DEPT_SYS, subj: "NET201" },
  { email: "teacher9@smartums.tj",  first: "Парвиз",   last: "Қодиров",  middle: "Сафарович",   spec: "Веб-технологияҳо",pos: "Муаллим",       deg: "master",     dept: DEPT_SYS, subj: "WEB201" },
  { email: "teacher10@smartums.tj", first: "Шавкат",   last: "Холов",    middle: "Раҳимович",   spec: "Зеҳни сунъӣ",     pos: "Дотсент",       deg: "phd",        dept: DEPT_SYS, subj: "AI301" },
];

const GROUPS = [
  "99999999-9999-9999-9999-999999999901",
  "99999999-9999-9999-9999-999999999902",
  "99999999-9999-9999-9999-999999999903",
  "99999999-9999-9999-9999-999999999904",
  "99999999-9999-9999-9999-999999999905",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );

  // SECURITY: seeding creates confirmed accounts and grants privileged roles,
  // so the caller must be signed in and hold super_admin.
  const authHeader = req.headers.get("Authorization") ?? "";
  const jsonRes = (b: unknown, s: number) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (!authHeader) return jsonRes({ error: "Unauthorized" }, 401);
  const callerClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user: caller }, error: callerErr } = await callerClient.auth.getUser();
  if (callerErr || !caller) return jsonRes({ error: "Unauthorized" }, 401);
  const { data: callerRoles } = await supabase
    .from("user_roles").select("role").eq("user_id", caller.id).is("revoked_at", null);
  if (!(callerRoles ?? []).some((r) => r.role === "super_admin")) {
    return jsonRes({ error: "Forbidden" }, 403);
  }
  if (!PASSWORD) return jsonRes({ error: "SEED_USERS_PASSWORD секрет танзим нашудааст" }, 400);



  const log: string[] = [];
  const errors: string[] = [];

  const ensureUser = async (email: string, first: string, last: string, middle: string): Promise<string | null> => {
    // Find existing
    const { data: list } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existing = list?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (existing) return existing.id;
    const { data: created, error } = await supabase.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { first_name: first, last_name: last, middle_name: middle, locale: "tg" },
    });
    if (error) {
      errors.push(`createUser ${email}: ${error.message}`);
      return null;
    }
    return created.user!.id;
  };

  const upsertProfile = async (userId: string, first: string, last: string, middle: string, email: string) => {
    await supabase.from("profiles").upsert({
      user_id: userId, first_name: first, last_name: last, middle_name: middle,
      email, locale: "tg", status: "active", must_change_password: false,
    }, { onConflict: "user_id" });
  };

  const grantRole = async (userId: string, role: string, faculty: string | null, department: string | null, group: string | null) => {
    await supabase.from("user_roles").insert({
      user_id: userId, role, faculty_id: faculty, department_id: department, group_id: group,
    });
  };

  // 1) Role users
  const createdRoleUsers: Record<string, string> = {};
  for (const u of ROLE_USERS) {
    const uid = await ensureUser(u.email, u.first, u.last, u.middle);
    if (!uid) continue;
    await upsertProfile(uid, u.first, u.last, u.middle, u.email);
    await grantRole(uid, u.role, u.faculty ?? null, u.department ?? null, u.group ?? null);
    createdRoleUsers[u.role] = uid;
    log.push(`role ${u.role} → ${u.email}`);
  }

  // 2) Teachers
  const teacherIds: { user_id: string; subj: string }[] = [];
  for (const t of TEACHERS) {
    const uid = await ensureUser(t.email, t.first, t.last, t.middle);
    if (!uid) continue;
    await upsertProfile(uid, t.first, t.last, t.middle, t.email);
    await grantRole(uid, "teacher", FACULTY_ID, t.dept, null);
    await supabase.from("teacher_profiles").insert({
      user_id: uid, faculty_id: FACULTY_ID, department_id: t.dept,
      position: t.pos, academic_degree: t.deg, specialization: t.spec,
      work_start_date: "2018-09-01", weekly_hours_limit: 36, is_full_time: true,
    });
    teacherIds.push({ user_id: uid, subj: t.subj });
    log.push(`teacher ${t.email}`);
  }

  // 3) Students - 50 (10 per group)
  const studentRows: { user_id: string; group_id: string; idx: number }[] = [];
  let counter = 1;
  for (let g = 0; g < GROUPS.length; g++) {
    for (let i = 0; i < 10; i++) {
      const isFemale = Math.random() < 0.45;
      const first = isFemale ? rnd(FEMALE_FIRST) : rnd(MALE_FIRST);
      const last = rnd(LAST_NAMES) + (isFemale ? "а" : "");
      const middle = isFemale ? rnd(MIDDLE_FROM_F) : rnd(MIDDLE_FROM);
      const email = `student${counter}@smartums.tj`;
      const uid = await ensureUser(email, first, last, middle);
      if (!uid) { counter++; continue; }
      await upsertProfile(uid, first, last, middle, email);
      await grantRole(uid, "student", FACULTY_ID, null, GROUPS[g]);

      const course = g < 3 ? 1 : 2;
      const admYear = course === 1 ? 2025 : 2024;
      const studentNumber = `S2025${String(counter).padStart(4, "0")}`;
      const { data: stuRow } = await supabase.from("students").insert({
        user_id: uid, student_id_number: studentNumber,
        group_id: GROUPS[g], faculty_id: FACULTY_ID, department_id: DEPT_INF,
        course, study_form: "full_time", funding_type: i % 3 === 0 ? "contract" : "budget",
        admission_year: admYear, status: "active",
        birth_date: `${2006 - course}-0${(i%9)+1}-15`,
        passport_number: `A${String(1000000 + counter)}`, citizenship: "TJ",
        address: `ш. Душанбе, к. Рӯдакӣ, х. ${100 + counter}`,
        education_level: "bachelor", gpa: (3 + Math.random() * 1.5).toFixed(2), total_credits: 60, total_credits_earned: 50,
      }).select("id").single();

      if (stuRow) studentRows.push({ user_id: uid, group_id: GROUPS[g], idx: counter });
      log.push(`student${counter} → ${email}`);
      counter++;
    }
  }

  // 4) Parent profile + link to first 3 students of group 4 (curator group)
  const parentUid = createdRoleUsers["parent"];
  if (parentUid) {
    const { data: pp } = await supabase.from("parent_profiles").insert({
      user_id: parentUid, relation: "father", workplace: "ТЛК «Барқи Тоҷик»", phone_alt: "+992 901 234567",
    }).select("id").single();
    if (pp) {
      const { data: kids } = await supabase.from("students")
        .select("id").eq("group_id", "99999999-9999-9999-9999-999999999904").limit(2);
      for (const k of kids ?? []) {
        await supabase.from("parent_students").insert({
          parent_id: pp.id, student_id: k.id, is_primary: true,
        });
      }
    }
  }

  return new Response(
    JSON.stringify({ ok: true, created: log.length, errors, sample: log.slice(0, 20) }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
