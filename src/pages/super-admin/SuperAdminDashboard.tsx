import { useEffect, useMemo, useState } from "react";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { useMaintenanceMode } from "@/hooks/useMaintenanceMode";
import { fetchFinanceSnapshot, fetchSecuritySnapshot, type FinanceSnapshot, type SecuritySnapshot } from "@/pages/admin/system-control/lib/api";
import {
  Users, Network, Building2, GraduationCap, Users2,
  UserPlus, Activity, BookOpen, ClipboardList,
  FileText, Database, Bell, ChevronRight,
  ShieldCheck, ShieldAlert, CheckCircle,
  Presentation, DoorOpen, Library, Layers,
  Calendar, Inbox, Lock, CreditCard, Sparkles, Settings,
  TrendingUp, AlertOctagon,
} from "lucide-react";

/* ─── 8 акцент-ранг ─── */
const PAL = [
  { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 44%)"  }, // blue
  { bg: "hsl(262 83% 58% / 0.1)", color: "hsl(262 83% 46%)"  }, // violet
  { bg: "hsl(45 93% 47% / 0.1)",  color: "hsl(38 92% 32%)"   }, // amber
  { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 48%)"    }, // rose
  { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)"  }, // green
  { bg: "hsl(200 98% 39% / 0.1)", color: "hsl(200 98% 30%)"  }, // cyan
  { bg: "hsl(25 95% 53% / 0.1)",  color: "hsl(25 95% 40%)"   }, // orange
  { bg: "hsl(339 90% 51% / 0.1)", color: "hsl(339 90% 40%)"  }, // pink
];

/* ─── статуси хатар (green/amber/red — ҳамеша семантикӣ, на декоративӣ) ─── */
const STATUS = {
  good:     { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.1)",  color: "hsl(38 92% 40%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 48%)"   },
  neutral:  { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 44%)" },
};

/* Ҳар ҷадвал enum-и статуси худро дорад — рӯйхатҳо ба toNorm() дар
 * ApprovalInboxPage мувофиқанд, вале барои ҳар ҷадвал ба enum-и воқеии он
 * маҳдуд шудаанд (арзиши берун аз enum боиси хатои 400-и Postgres мешавад). */
const PENDING_SYLLABI = ["draft", "submitted"] as const;
const PENDING_ORDERS = ["draft", "submitted"] as const;
const PENDING_CHECKS = ["submitted", "under_review"] as const;
const PENDING_DORMS = ["submitted", "under_review"] as const;
const PENDING_BOOKS = ["pending"] as const;

interface Counts {
  students: number; teachers: number; faculties: number;
  departments: number; groups: number; subjects: number;
  syllabi: number; users: number; classrooms: number;
  homework: number; schedules: number; audit: number;
  contracts: number; books: number; announcements: number;
}

interface AuditRow { id: string; actor: string; action: string; entity_type: string; created_at: string }
interface FacultyRow { faculty: string; departments: number; groups: number; students: number }

const ACTION_LABEL: Record<string, string> = {
  insert: "Эҷод", update: "Навсозӣ", delete: "Нест",
  select: "Дид", login: "Вуруд",
};

const SENSITIVE_ENTITIES = new Set(["user_roles", "security_events", "system_settings", "profiles"]);

function fmtMoney(n: number): string {
  return `${n.toLocaleString("tg-TJ", { maximumFractionDigits: 0 })} TJS`;
}

async function resolveActorName(actorId: string | null): Promise<string> {
  if (!actorId) return "Система";
  const { data } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", actorId).maybeSingle();
  const name = `${data?.first_name ?? ""} ${data?.last_name ?? ""}`.trim();
  return name || "Система";
}

/* ══════════════════════════════════════════════════════════════ */
export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { enabled: maintenanceOn } = useMaintenanceMode();
  const [counts,      setCounts]      = useState<Counts | null>(null);
  const [auditRows,   setAuditRows]   = useState<AuditRow[]>([]);
  const [facultyTree, setFacultyTree] = useState<FacultyRow[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<number | null>(null);
  const [security,    setSecurity]    = useState<SecuritySnapshot | null>(null);
  const [finance,     setFinance]     = useState<FinanceSnapshot | null>(null);
  const [newStudentsWeek, setNewStudentsWeek] = useState<number | null>(null);
  const [loading,     setLoading]     = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const [
          students, teachers, faculties, departments, groups,
          subjects, syllabi, users, classrooms,
          homework, schedules, audit, contracts, books, announcements,
          pendingSyllabi, pendingOrders, pendingChecks, pendingDorms, pendingBooks,
          securitySnap, financeSnap, newStudents,
        ] = await Promise.all([
          supabase.from("students").select("id",          { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("user_roles").select("id",        { count: "exact", head: true }).eq("role","teacher").is("revoked_at", null),
          supabase.from("faculties").select("id",         { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("departments").select("id",       { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("groups").select("id",            { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("subjects").select("id",          { count: "exact", head: true }),
          supabase.from("syllabi").select("id",           { count: "exact", head: true }),
          supabase.from("profiles").select("id",          { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("classrooms").select("id",        { count: "exact", head: true }),
          supabase.from("homework_assignments").select("id", { count: "exact", head: true }),
          supabase.from("schedule_lessons").select("id",  { count: "exact", head: true }),
          supabase.from("audit_logs").select("id",        { count: "exact", head: true }),
          supabase.from("student_contracts").select("id", { count: "exact", head: true }),
          supabase.from("books").select("id",             { count: "exact", head: true }),
          supabase.from("announcements").select("id",     { count: "exact", head: true }),
          supabase.from("syllabi").select("id",           { count: "exact", head: true }).is("deleted_at", null).in("status", PENDING_SYLLABI),
          // student_orders.status enum has drifted between migrations (generated types vs.
          // actual live schema disagree) — fetch broadly and filter client-side below rather
          // than risk a 400 from an invalid enum literal in a server-side .in() filter.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any).from("student_orders").select("id, status").is("deleted_at", null).limit(5000),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any).from("check_submissions").select("id", { count: "exact", head: true }).in("status", PENDING_CHECKS),
          supabase.from("dorm_applications").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", PENDING_DORMS),
          supabase.from("teacher_book_submissions").select("id", { count: "exact", head: true }).in("status", PENDING_BOOKS),
          fetchSecuritySnapshot().catch(() => null),
          fetchFinanceSnapshot().catch(() => null),
          supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null).gte("created_at", weekAgo),
        ]);
        if (!cancelled) {
          setCounts({
            students: students.count ?? 0, teachers: teachers.count ?? 0,
            faculties: faculties.count ?? 0, departments: departments.count ?? 0,
            groups: groups.count ?? 0, subjects: subjects.count ?? 0,
            syllabi: syllabi.count ?? 0, users: users.count ?? 0,
            classrooms: classrooms.count ?? 0, homework: homework.count ?? 0,
            schedules: schedules.count ?? 0, audit: audit.count ?? 0,
            contracts: contracts.count ?? 0, books: books.count ?? 0,
            announcements: announcements.count ?? 0,
          });
          const pendingOrdersCount = ((pendingOrders.data ?? []) as { status: string }[])
            .filter(o => (PENDING_ORDERS as readonly string[]).includes(o.status)).length;
          setPendingApprovals(
            (pendingSyllabi.count ?? 0) + pendingOrdersCount + (pendingChecks.count ?? 0) +
            (pendingDorms.count ?? 0) + (pendingBooks.count ?? 0)
          );
          setSecurity(securitySnap);
          setFinance(financeSnap);
          setNewStudentsWeek(newStudents.count ?? 0);
        }

        /* ── Факултет-дарахт ── */
        const { data: facData } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
        if (facData && !cancelled) {
          const tree = await Promise.all(facData.map(async f => {
            const [{ count: d }, { count: g }, { count: s }] = await Promise.all([
              supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
              supabase.from("groups").select("id",      { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
              supabase.from("students").select("id",    { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
            ]);
            return { faculty: f.name_tg, departments: d ?? 0, groups: g ?? 0, students: s ?? 0 };
          }));
          if (!cancelled) setFacultyTree(tree.sort((a, b) => b.students - a.students));
        }

        /* ── Аудит ── */
        const { data: auditData } = await supabase.from("audit_logs")
          .select("id, actor_id, action, entity_type, created_at")
          .order("created_at", { ascending: false }).limit(8);
        if (auditData && !cancelled) {
          const actorIds = [...new Set(auditData.map(a => a.actor_id).filter((id): id is string => !!id))];
          const { data: profiles } = actorIds.length
            ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", actorIds)
            : { data: [] as { user_id: string; first_name: string | null; last_name: string | null }[] };
          const pMap = Object.fromEntries((profiles ?? []).map(p => [p.user_id, `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim()]));
          setAuditRows(auditData.map(a => ({
            id: a.id, action: a.action, entity_type: a.entity_type, created_at: a.created_at,
            actor: pMap[a.actor_id ?? ""] || "Система",
          })));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /* ── Огоҳии зинда: сатрҳои нави audit_logs фавран дар рӯйхат пайдо мешаванд ── */
  useEffect(() => {
    const channel = supabase
      .channel("dashboard-audit-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_logs" }, payload => {
        const row = payload.new as { id: string; actor_id: string | null; action: string; entity_type: string; created_at: string };
        resolveActorName(row.actor_id).then(actor => {
          setAuditRows(prev => [{ id: row.id, action: row.action, entity_type: row.entity_type, created_at: row.created_at, actor }, ...prev].slice(0, 8));
          setCounts(prev => prev ? { ...prev, audit: prev.audit + 1 } : prev);
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const n = (val: number | undefined) => val?.toLocaleString("tg-TJ") ?? "—";

  /* ── Асосӣ 8 рақам ── */
  const STATS = [
    { label: "Донишҷӯён",   val: counts?.students,   icon: GraduationCap, pal: PAL[0], href: "/super-admin/students",   delta: newStudentsWeek },
    { label: "Омӯзгорон",   val: counts?.teachers,   icon: Users,         pal: PAL[1], href: "/super-admin/teachers"   },
    { label: "Факултетҳо",  val: counts?.faculties,  icon: Building2,     pal: PAL[3], href: "/super-admin/faculties"  },
    { label: "Кафедраҳо",   val: counts?.departments,icon: Network,       pal: PAL[2], href: "/super-admin/departments"},
    { label: "Гурӯҳҳо",     val: counts?.groups,     icon: Users2,        pal: PAL[4], href: "/super-admin/groups"     },
    { label: "Фанҳо",       val: counts?.subjects,   icon: BookOpen,      pal: PAL[5], href: "/super-admin/subjects"   },
    { label: "Силлабусҳо",  val: counts?.syllabi,    icon: FileText,      pal: PAL[6], href: "/super-admin/syllabus"   },
    { label: "Корбарон",    val: counts?.users,      icon: UserPlus,      pal: PAL[7], href: "/super-admin/users"      },
  ];

  /* ── Ниёз ба таваҷҷуҳ: сигналҳои воқеан амалиётӣ, на рақами сохторӣ ── */
  const failedLogins = security?.failedLogins24h ?? null;
  const secEvents = security?.recentEvents ?? null;
  const ATTENTION = [
    {
      label: "Тасдиқоти интизорӣ", val: pendingApprovals, icon: Inbox, href: "/super-admin/approvals",
      status: pendingApprovals == null ? STATUS.neutral : pendingApprovals > 10 ? STATUS.critical : pendingApprovals > 0 ? STATUS.warning : STATUS.good,
      hint: "Дархостҳое, ки бояд аз ҷониби шумо баррасӣ шаванд",
    },
    {
      label: "Рӯйдодҳои амниятии ҳалнашуда", val: secEvents, icon: ShieldAlert, href: "/super-admin/audit-logs",
      status: secEvents == null ? STATUS.neutral : secEvents > 0 ? STATUS.critical : STATUS.good,
      hint: "Аз Маркази амният — ҳанӯз ҳал нашудаанд",
    },
    {
      label: "Воридшавии ноком (24 соат)", val: failedLogins, icon: Lock, href: "/super-admin/audit-logs",
      status: failedLogins == null ? STATUS.neutral : failedLogins > 5 ? STATUS.critical : failedLogins > 0 ? STATUS.warning : STATUS.good,
      hint: "Кӯшиши воридшавии номуваффақ дар 24 соати охир",
    },
    {
      label: "Қарзи молиявии умумӣ", val: finance ? fmtMoney(finance.totalBalance) : null, icon: CreditCard, href: "/super-admin/contracts",
      status: STATUS.neutral, hint: `${finance?.contractCount ?? 0} шартнома — маблағи пардохтнашуда`,
    },
  ];

  const maxFacultyStudents = Math.max(1, ...facultyTree.map(f => f.students));

  /* ── AI Insight: prompt-и воқеӣ аз рӯи маълумоти умумидонишгоҳии ҳозира ── */
  const aiPrompt = useMemo(() => {
    if (loading || !counts) return null;
    const dataSummary = [
      `Донишҷӯён: ${counts.students} | Омӯзгорон: ${counts.teachers} | Факултетҳо: ${counts.faculties}`,
      `Тасдиқоти интизорӣ: ${pendingApprovals ?? "—"}`,
      `Рӯйдодҳои амниятии ҳалнашуда: ${secEvents ?? "—"}`,
      `Воридшавии ноком (24 соат): ${failedLogins ?? "—"}`,
      `Қарзи молиявии умумӣ: ${finance ? fmtMoney(finance.totalBalance) : "—"}`,
    ].join("\n");
    return `Ту ёрдамчии таҳлилии Супер-администратори системаи донишгоҳ ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — муҳимтарин масъала ва як тавсияи амалӣ. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:\n\n${dataSummary}`;
  }, [loading, counts, pendingApprovals, secEvents, failedLogins, finance]);

  const quickInsights: QuickInsight[] = useMemo(() => {
    if (loading || !counts) return [];
    const out: QuickInsight[] = [];
    if ((pendingApprovals ?? 0) > 10) out.push({ text: `${pendingApprovals} тасдиқоти интизорӣ ҷамъ шудааст.`, tone: "critical" });
    else if ((pendingApprovals ?? 0) > 0) out.push({ text: `${pendingApprovals} тасдиқот дар интизори баррасӣ.`, tone: "warning" });
    if ((secEvents ?? 0) > 0) out.push({ text: `${secEvents} рӯйдоди амниятии ҳалнашуда мавҷуд аст.`, tone: "critical" });
    if ((failedLogins ?? 0) > 5) out.push({ text: `${failedLogins} воридшавии ноком дар 24 соати охир — эҳтимоли ҳамла.`, tone: "warning" });
    if (out.length === 0) out.push({ text: "Ҳама нишондиҳандаҳои асосии система дар доираи мӯътадил қарор доранд.", tone: "good" });
    return out;
  }, [loading, counts, pendingApprovals, secEvents, failedLogins]);

  /* ── Навигатсияи зуд (ҳар мақсад — танҳо як бор, ҳеҷ ҳадафи вайрон нест) ── */
  const NAV = [
    { label: "Корбарон",              icon: Users,          href: "/super-admin/users",          count: counts?.users        },
    { label: "Факултетҳо",            icon: Building2,      href: "/super-admin/faculties",      count: counts?.faculties    },
    { label: "Кафедраҳо",             icon: Network,        href: "/super-admin/departments",    count: counts?.departments  },
    { label: "Гурӯҳҳо",               icon: Users2,         href: "/super-admin/groups",         count: counts?.groups       },
    { label: "Фанҳо",                 icon: BookOpen,       href: "/super-admin/subjects",       count: counts?.subjects     },
    { label: "Аудиторияҳо",           icon: DoorOpen,       href: "/super-admin/classrooms",     count: counts?.classrooms   },
    { label: "Нақшаи таълимӣ",        icon: Layers,         href: "/super-admin/curriculum",     count: null                 },
    { label: "Силлабусҳо",            icon: FileText,       href: "/super-admin/syllabus",       count: counts?.syllabi      },
    { label: "Тасдиқот",              icon: CheckCircle,    href: "/super-admin/approvals",      count: pendingApprovals     },
    { label: "Вазифаҳо",              icon: ClipboardList,  href: "/super-admin/homework",       count: counts?.homework     },
    { label: "Ҷадвали дарсӣ",         icon: Calendar,       href: "/super-admin/schedule",       count: counts?.schedules    },
    { label: "Китобхона",             icon: Library,        href: "/super-admin/library",        count: counts?.books        },
    { label: "Шартномаҳо",            icon: Presentation,   href: "/super-admin/contracts",      count: counts?.contracts    },
    { label: "Эълонҳо",               icon: Bell,           href: "/super-admin/announcements",  count: counts?.announcements},
    { label: "Маркази мубодилаи маълумот", icon: Database,   href: "/super-admin/import-export",  count: null                 },
    { label: "Маркази амалиёти AI",   icon: Sparkles,       href: "/super-admin/ai-settings",    count: null                 },
    { label: "Маркази идораи система",icon: Settings,       href: "/super-admin/settings",       count: null                 },
    { label: "Маркази амният",        icon: ShieldAlert,    href: "/super-admin/audit-logs",     count: secEvents            },
  ];

  const today = new Date().toLocaleDateString("tg-TJ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="w-full space-y-5">

      {/* ── Банери сарлавҳа ── */}
      <div className="relative overflow-hidden rounded-2xl p-6 md:p-8"
        style={{ background: "linear-gradient(135deg, hsl(222 84% 12%) 0%, hsl(240 30% 18%) 100%)" }}>
        {/* Декоратив */}
        <div className="absolute top-0 right-0 h-full w-1/3 opacity-5 pointer-events-none flex items-center justify-end pr-8">
          <Database className="h-40 w-40 text-white" />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full animate-pulse" style={{ background: maintenanceOn ? "hsl(0 84% 60%)" : "hsl(142 71% 45%)" }} />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em]" style={{ color: "rgba(255,255,255,0.45)" }}>
                SMART UMS — Маркази идоракунӣ
              </span>
            </div>
            <h1 className="text-[26px] md:text-[32px] font-black tracking-tight text-white leading-tight">
              Дашборди Маъмур
            </h1>
            <p className="text-[13px]" style={{ color: "rgba(255,255,255,0.5)" }}>{today}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              maintenanceOn
                ? { icon: AlertOctagon, label: "Ҳолати таъмир фаъол аст", warn: true }
                : { icon: ShieldCheck,  label: "Система фаъол", warn: false },
              { icon: Activity, label: `${n(counts?.audit)} амал`, warn: false },
            ].map((b, i) => (
              <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold"
                style={b.warn
                  ? { background: "hsl(0 84% 60% / 0.18)", color: "hsl(0 84% 75%)", border: "1px solid hsl(0 84% 60% / 0.4)" }
                  : { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <b.icon className="h-3.5 w-3.5" />{b.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Ниёз ба таваҷҷуҳ ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3"
          style={{ color: "hsl(var(--muted-foreground))" }}>Ниёз ба таваҷҷуҳ</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ATTENTION.map((a, i) => (
            <button key={i} onClick={() => navigate(a.href)}
              className="group rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              style={{ background: "hsl(var(--card))", border: `1px solid ${a.status === STATUS.critical ? "hsl(0 84% 60% / 0.35)" : "hsl(var(--border))"}` }}>
              <div className="flex items-start justify-between mb-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: a.status.bg }}>
                  <a.icon className="h-4.5 w-4.5" style={{ color: a.status.color }} />
                </div>
                <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: a.status.color }} />
              </div>
              <div className="text-[22px] font-black leading-none mb-1" style={{ color: a.status.color }}>
                {loading ? <Skeleton className="h-7 w-14 rounded-lg" /> : (a.val ?? "—")}
              </div>
              <p className="text-[12px] font-medium mb-1" style={{ color: "hsl(var(--foreground))" }}>{a.label}</p>
              <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{a.hint}</p>
            </button>
          ))}
        </div>
      </div>

      {/* ── Хулосаи AI ── */}
      <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />

      {/* ── 8 статистика ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STATS.map((s, i) => (
          <button key={i} onClick={() => navigate(s.href)}
            className="group rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-start justify-between mb-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center"
                style={{ background: s.pal.bg }}>
                <s.icon className="h-4.5 w-4.5" style={{ color: s.pal.color }} />
              </div>
              <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: s.pal.color }} />
            </div>
            <div className="flex items-baseline gap-1.5 mb-1">
              <div className="text-[22px] font-black leading-none" style={{ color: s.pal.color }}>
                {loading ? <Skeleton className="h-7 w-14 rounded-lg" /> : n(s.val)}
              </div>
              {!loading && !!s.delta && (
                <span className="flex items-center gap-0.5 text-[10.5px] font-bold" style={{ color: "hsl(142 71% 34%)" }}>
                  <TrendingUp className="h-3 w-3" />+{s.delta}
                </span>
              )}
            </div>
            <p className="text-[12px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
          </button>
        ))}
      </div>

      {/* ── Зуд-навигатсия ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3"
          style={{ color: "hsl(var(--muted-foreground))" }}>Зуд-дастрасӣ</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {NAV.map((navItem, i) => (
            <button key={i} onClick={() => navigate(navItem.href)}
              className="group flex flex-col items-center gap-2 py-3 px-2 rounded-2xl transition-all duration-150 hover:bg-[hsl(var(--accent))]"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center transition-colors"
                style={{ background: `${PAL[i % 8].bg}`, color: PAL[i % 8].color }}>
                <navItem.icon className="h-4 w-4" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-semibold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{navItem.label}</p>
                {navItem.count != null && (
                  <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{navItem.count}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Таблицаи факултетҳо + аудит ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Сохтори факултетҳо */}
        <div className="lg:col-span-2 rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between px-5 py-4"
            style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Сохтори факултетҳо</h2>
            </div>
            <button onClick={() => navigate("/super-admin/faculties")}
              className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70 transition-opacity"
              style={{ color: "hsl(var(--primary))" }}>
              Ҳама <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-5 py-3.5"><Skeleton className="h-10 w-full rounded-xl" /></div>
              ))
            ) : facultyTree.length === 0 ? (
              <p className="px-5 py-6 text-center text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                Факултет ёфт нашуд
              </p>
            ) : facultyTree.map((f, i) => (
              <div key={i} className="px-5 py-3.5 hover:bg-[hsl(var(--accent)/0.5)] transition-colors">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{f.faculty}</p>
                  <span className="text-[11px] font-mono flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{f.students} дон.</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden mb-1.5" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full" style={{ width: `${(f.students / maxFacultyStudents) * 100}%`, background: "hsl(var(--primary))" }} />
                </div>
                <div className="flex items-center gap-3 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <span>{f.departments} каф.</span>
                  <span>·</span>
                  <span>{f.groups} гурӯҳ</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Журнали аудит */}
        <div className="lg:col-span-3 rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between px-5 py-4"
            style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Охирин амалиётҳо</h2>
            </div>
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
              style={{ background: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)" }}>
              <span className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: "hsl(142 71% 45%)" }} />
              Дар вақти воқеӣ
            </span>
          </div>
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                {["Иҷрокор", "Амал", "Ҷадвал", "Вақт"].map((h, i) => (
                  <th key={i} className={`py-3 text-left text-[11px] font-semibold ${i === 0 ? "pl-5" : "px-3"} ${i === 3 ? "text-right pr-5" : ""}`}
                    style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <td colSpan={4} className="py-3 pl-5"><Skeleton className="h-4 w-full rounded-lg" /></td>
                  </tr>
                ))
              ) : auditRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[12px]"
                    style={{ color: "hsl(var(--muted-foreground))" }}>Амалиёте нест</td>
                </tr>
              ) : auditRows.map((a, i) => {
                const sensitive = SENSITIVE_ENTITIES.has(a.entity_type) || a.action === "delete";
                return (
                  <tr key={a.id} className="group hover:bg-[hsl(var(--accent)/0.5)] transition-colors"
                    style={i < auditRows.length - 1 ? { borderBottom: "1px solid hsl(var(--border))" } : {}}>
                    <td className="pl-5 py-3">
                      <div className="flex items-center gap-1.5">
                        {sensitive && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: "hsl(0 84% 60%)" }} title="Амали ҳассос" />}
                        <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.actor}</p>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                        style={sensitive
                          ? { background: "hsl(0 84% 60% / 0.1)", color: "hsl(0 84% 48%)" }
                          : { background: "hsl(var(--primary)/0.08)", color: "hsl(var(--primary))" }}>
                        {ACTION_LABEL[a.action] ?? a.action}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-[11.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {a.entity_type}
                      </span>
                    </td>
                    <td className="pr-5 py-3 text-right">
                      <span className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {new Date(a.created_at).toLocaleTimeString("tg-TJ", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
