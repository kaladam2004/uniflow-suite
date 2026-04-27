import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  SmartShell,
  SmartCard,
  SmartStatCard,
  SmartTable,
  SmartBadge,
  type SmartSidebarItem,
} from "@/components/smart";
import {
  LayoutDashboard,
  Users,
  Network,
  Building2,
  GraduationCap,
  Users2,
  Presentation,
  BookOpen,
  ClipboardList,
  FileText,
  ScrollText,
  CalendarDays,
  AlertTriangle,
  GanttChartSquare,
  Award,
  Receipt,
  BookMarked,
  Home,
  Megaphone,
  History,
  Settings as SettingsIcon,
  UserPlus,
  Plus,
  Pencil,
  Trash2,
  Eye,
} from "lucide-react";

// ==================== Sidebar items ====================
const SUPER_ADMIN_ITEMS: SmartSidebarItem[] = [
  { to: "/super-admin", label: "Панели асосӣ", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Идоракунии корбарон", icon: Users },
  { to: "/admin/roles", label: "Роли корбарон", icon: Network },
  { to: "/admin/faculties", label: "Факултетҳо", icon: Building2 },
  { to: "/admin/departments", label: "Кафедраҳо", icon: GraduationCap },
  { to: "/admin/groups", label: "Гурӯҳҳо", icon: Users2 },
  { to: "/admin/classrooms", label: "Аудиторияҳо", icon: Presentation },
  { to: "/admin/subjects", label: "Фанҳо", icon: BookOpen },
  { to: "/admin/curriculum", label: "Нақшаи таълим", icon: ClipboardList },
  { to: "/syllabus", label: "Силлабусҳо", icon: FileText },
  { to: "/homework", label: "Вазифаҳо", icon: ScrollText },
  { to: "/journal", label: "Журнали электронӣ", icon: ScrollText },
  { to: "/schedule", label: "Ҷадвали дарсҳо", icon: CalendarDays },
  { to: "/exams", label: "Имтиҳонҳо", icon: GanttChartSquare },
  { to: "/results", label: "Натиҷаҳо", icon: Award },
  { to: "/contracts", label: "Шартномаҳо", icon: Receipt },
  { to: "/library", label: "Китобхона", icon: BookMarked },
  { to: "/dormitory", label: "Хобгоҳ", icon: Home },
  { to: "/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/admin/audit-logs", label: "Audit Logs", icon: History },
  { to: "/admin/calendar", label: "Тақвими таълим", icon: CalendarDays },
  { to: "/admin/approval-inbox", label: "Тасдиқҳо", icon: ClipboardList },
  { to: "/admin/settings", label: "Танзимоти система", icon: SettingsIcon },
];

// ==================== Types ====================
interface Counts {
  students: number;
  teachers: number;
  faculties: number;
  departments: number;
  groups: number;
  classrooms: number;
  subjects: number;
  users: number;
  assignments: number;
  syllabi: number;
  homework: number;
  schedules: number;
  finalResults: number;
  contracts: number;
  books: number;
  dorms: number;
  announcements: number;
  audit: number;
  exams: number;
}

interface UserRow {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
}

interface FacultyTreeRow {
  faculty: string;
  departments: number;
  groups: number;
  students: number;
}

interface AnnouncementRow {
  id: string;
  title: string;
  category: string | null;
  created_at: string;
}

interface AuditRow {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  created_at: string;
}

// ==================== Page ====================
export default function SuperAdminDashboard() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();

  const [counts, setCounts] = useState<Counts | null>(null);
  const [recentUsers, setRecentUsers] = useState<UserRow[]>([]);
  const [facultyTree, setFacultyTree] = useState<FacultyTreeRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // ===== Counts (parallel) =====
        const [
          students, teachers, faculties, departments, groups, classrooms,
          subjects, users, assignments, syllabi, homework, schedules,
          finalResults, contracts, books, dorms, announcementsCount, audit, exams,
        ] = await Promise.all([
          supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
          supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("classrooms").select("id", { count: "exact", head: true }),
          supabase.from("subjects").select("id", { count: "exact", head: true }),
          supabase.from("profiles").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("teacher_loads").select("id", { count: "exact", head: true }),
          supabase.from("syllabi").select("id", { count: "exact", head: true }),
          supabase.from("homework_assignments").select("id", { count: "exact", head: true }),
          supabase.from("schedule_lessons").select("id", { count: "exact", head: true }),
          supabase.from("final_results").select("id", { count: "exact", head: true }),
          supabase.from("student_contracts").select("id", { count: "exact", head: true }),
          supabase.from("books").select("id", { count: "exact", head: true }),
          supabase.from("dorm_allocations").select("id", { count: "exact", head: true }),
          supabase.from("announcements").select("id", { count: "exact", head: true }),
          supabase.from("audit_logs").select("id", { count: "exact", head: true }),
          supabase.from("exams").select("id", { count: "exact", head: true }),
        ]);

        if (cancelled) return;

        setCounts({
          students: students.count ?? 0,
          teachers: teachers.count ?? 0,
          faculties: faculties.count ?? 0,
          departments: departments.count ?? 0,
          groups: groups.count ?? 0,
          classrooms: classrooms.count ?? 0,
          subjects: subjects.count ?? 0,
          users: users.count ?? 0,
          assignments: assignments.count ?? 0,
          syllabi: syllabi.count ?? 0,
          homework: homework.count ?? 0,
          schedules: schedules.count ?? 0,
          finalResults: finalResults.count ?? 0,
          contracts: contracts.count ?? 0,
          books: books.count ?? 0,
          dorms: dorms.count ?? 0,
          announcements: announcementsCount.count ?? 0,
          audit: audit.count ?? 0,
          exams: exams.count ?? 0,
        });

        // ===== Recent users + roles =====
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role")
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
          .limit(50);

        if (rolesData && rolesData.length > 0) {
          const userIds = Array.from(new Set(rolesData.map((r) => r.user_id))).slice(0, 5);
          const { data: profilesData } = await supabase
            .from("profiles")
            .select("user_id, first_name, last_name, email, status")
            .in("user_id", userIds);

          const rows: UserRow[] = userIds
            .map((uid) => {
              const p = profilesData?.find((x) => x.user_id === uid);
              const r = rolesData.find((x) => x.user_id === uid);
              if (!p) return null;
              return {
                user_id: uid,
                full_name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "—",
                email: p.email ?? "—",
                role: r?.role ?? "—",
                status: p.status ?? "active",
              };
            })
            .filter(Boolean) as UserRow[];

          if (!cancelled) setRecentUsers(rows);
        }

        // ===== Faculty tree (departments + groups + students per faculty) =====
        const { data: facData } = await supabase
          .from("faculties")
          .select("id, name_tg")
          .is("deleted_at", null);

        if (facData) {
          const tree: FacultyTreeRow[] = await Promise.all(
            facData.map(async (f) => {
              const [{ count: dCount }, { count: gCount }, { count: sCount }] = await Promise.all([
                supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
                supabase.from("groups").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
                supabase.from("students").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
              ]);
              return {
                faculty: f.name_tg,
                departments: dCount ?? 0,
                groups: gCount ?? 0,
                students: sCount ?? 0,
              };
            })
          );
          if (!cancelled) setFacultyTree(tree);
        }

        // ===== Announcements =====
        const { data: annData } = await supabase
          .from("announcements")
          .select("id, title, category, created_at")
          .order("created_at", { ascending: false })
          .limit(5);
        if (!cancelled && annData) setAnnouncements(annData as any);

        // ===== Audit =====
        const { data: auditData } = await supabase
          .from("audit_logs")
          .select("id, actor_id, action, entity_type, created_at")
          .order("created_at", { ascending: false })
          .limit(5);
        if (auditData) {
          const actorIds = Array.from(new Set(auditData.map((a: any) => a.actor_id).filter(Boolean)));
          const { data: actorProfiles } = actorIds.length
            ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", actorIds)
            : { data: [] as any[] };
          const rows: AuditRow[] = auditData.map((a: any) => {
            const p = actorProfiles?.find((x: any) => x.user_id === a.actor_id);
            return {
              id: a.id,
              actor: p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() : "Система",
              action: a.action,
              entity_type: a.entity_type,
              created_at: a.created_at,
            };
          });
          if (!cancelled) setAuditRows(rows);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "Super Admin";

  return (
    <SmartShell
      brand="SMART UMS"
      user={{ name: userName, role: "Super Admin", avatarUrl: profile?.avatar_url }}
      items={SUPER_ADMIN_ITEMS}
      pageTitle="Супер Администратор"
      pageSubtitle="Панели идоракунии умумии система"
    >
      {/* ============ ROW 1: 8 KPI cards ============ */}
      <section className="mb-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
          <SmartStatCard label="Донишҷӯён" value={counts?.students ?? "—"} icon={GraduationCap} tone="blue" delta={{ value: "+12 ин ҳафта", direction: "up" }} />
          <SmartStatCard label="Муаллимон" value={counts?.teachers ?? "—"} icon={Users} tone="violet" delta={{ value: "+2 ин ҳафта", direction: "up" }} />
          <SmartStatCard label="Кафедраҳо" value={counts?.departments ?? "—"} icon={Network} tone="amber" />
          <SmartStatCard label="Факултетҳо" value={counts?.faculties ?? "—"} icon={Building2} tone="rose" />
          <SmartStatCard label="Гурӯҳҳо" value={counts?.groups ?? "—"} icon={Users2} tone="green" />
          <SmartStatCard label="Аудиторияҳо" value={counts?.classrooms ?? "—"} icon={Presentation} tone="cyan" />
          <SmartStatCard label="Имтиҳонҳо" value={counts?.exams ?? "—"} icon={GanttChartSquare} tone="orange" />
          <SmartStatCard label="Корбарон" value={counts?.users ?? "—"} icon={UserPlus} tone="slate" delta={{ value: "+5 ин ҳафта", direction: "up" }} />
        </div>
      </section>

      {/* ============ ROW 2: 4 columns (Users / Org tree / Faculty stats / Activity) ============ */}
      <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* 2. Users management */}
        <SmartCard
          number={2}
          title="Идоракунии корбарон"
          flush
          className="lg:col-span-5"
          action={
            <button className="smart-btn smart-btn-primary" onClick={() => navigate("/admin/users")}>
              <Plus className="h-3.5 w-3.5" />
              Корбари нав
            </button>
          }
        >
          <SmartTable
            columns={[
              { key: "n", header: "№", width: "40px", render: (_, i) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
              { key: "name", header: "Ном ва насаб", render: (r: UserRow) => <span className="font-medium text-[hsl(var(--sm-text))]">{r.full_name}</span> },
              { key: "email", header: "Email", render: (r: UserRow) => <span className="text-[hsl(var(--sm-text-muted))]">{r.email}</span> },
              { key: "role", header: "Роль", render: (r: UserRow) => <SmartBadge variant="info">{r.role.toUpperCase()}</SmartBadge> },
              { key: "status", header: "Статус", render: (r: UserRow) => <SmartBadge variant={r.status === "active" ? "success" : "neutral"}>{r.status}</SmartBadge> },
              {
                key: "actions",
                header: "Амалиёт",
                width: "100px",
                render: () => (
                  <div className="flex gap-1">
                    <button className="smart-btn-ghost smart-btn"><Pencil className="h-3.5 w-3.5" /></button>
                    <button className="smart-btn-danger-ghost smart-btn"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ),
              },
            ]}
            rows={recentUsers}
            rowKey={(r) => r.user_id}
            emptyMessage={loading ? "Бор шуда истодааст..." : "Корбарон ҳоло нестанд"}
          />
        </SmartCard>

        {/* 3. Faculty/Org tree */}
        <SmartCard
          number={3}
          title="Сохтори ташкилотӣ"
          className="lg:col-span-3"
          action={<button className="smart-btn-ghost smart-btn"><Eye className="h-3.5 w-3.5" /></button>}
        >
          <ul className="space-y-1.5 text-[12.5px]">
            {facultyTree.length === 0 ? (
              <li className="text-[hsl(var(--sm-text-muted))]">{loading ? "Бор шуда..." : "Маълумот нест"}</li>
            ) : (
              facultyTree.map((f, idx) => (
                <li key={idx}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[hsl(var(--sm-text))]">{idx + 1}. {f.faculty}</span>
                    <SmartBadge variant="violet">{f.departments}</SmartBadge>
                  </div>
                  <div className="ml-3 mt-0.5 text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                    {f.groups} гурӯҳ · {f.students} донишҷӯ
                  </div>
                </li>
              ))
            )}
          </ul>
        </SmartCard>

        {/* 4. Faculty stats */}
        <SmartCard
          number={4}
          title="Гурӯҳҳо аз рӯи факултетҳо"
          flush
          className="lg:col-span-4"
        >
          <SmartTable
            columns={[
              { key: "f", header: "Факултет", render: (r: FacultyTreeRow) => <span className="font-medium">{r.faculty}</span> },
              { key: "g", header: "Гурӯҳҳо", numeric: true, render: (r: FacultyTreeRow) => r.groups },
              { key: "s", header: "Донишҷӯён", numeric: true, render: (r: FacultyTreeRow) => r.students },
              { key: "st", header: "Статус", render: () => <SmartBadge variant="success">ACTIVE</SmartBadge> },
            ]}
            rows={facultyTree}
            rowKey={(r, i) => `${r.faculty}-${i}`}
            emptyMessage={loading ? "Бор шуда..." : "Маълумот нест"}
          />
        </SmartCard>
      </section>

      {/* ============ ROW 3: 4 module cards (counts) ============ */}
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SmartCard number={5} title="Тайиноти муаллимон">
          <ModuleCount value={counts?.assignments ?? 0} label="тайинот" cta="Идоракунӣ" onClick={() => navigate("/journal")} />
        </SmartCard>
        <SmartCard number={6} title="Силлабусҳо (Syllabus)">
          <ModuleCount value={counts?.syllabi ?? 0} label="силлабус" cta="Дидан" onClick={() => navigate("/syllabus")} />
        </SmartCard>
        <SmartCard number={7} title="Вазифаҳо (Homework)">
          <ModuleCount value={counts?.homework ?? 0} label="вазифа" cta="Дидан" onClick={() => navigate("/homework")} />
        </SmartCard>
        <SmartCard number={8} title="Журнали электронӣ">
          <ModuleCount value={counts?.schedules ?? 0} label="дарс" cta="Назорат" onClick={() => navigate("/journal")} />
        </SmartCard>
      </section>

      {/* ============ ROW 4: 4 more (Schedule, Conflicts, Exams, Results) ============ */}
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SmartCard number={9} title="Ҷадвали дарсҳо">
          <ModuleCount value={counts?.schedules ?? 0} label="ҷадвал" cta="Дидан" onClick={() => navigate("/schedule")} />
        </SmartCard>
        <SmartCard number={10} title="Имтиҳонҳо">
          <ModuleCount value={counts?.exams ?? 0} label="имтиҳон" cta="Идоракунӣ" onClick={() => navigate("/exams")} />
        </SmartCard>
        <SmartCard number={11} title="Натиҷаҳои ниҳоӣ">
          <ModuleCount value={counts?.finalResults ?? 0} label="натиҷа" cta="Дидан" onClick={() => navigate("/results")} />
        </SmartCard>
        <SmartCard number={12} title="Шартномаҳо">
          <ModuleCount value={counts?.contracts ?? 0} label="шартнома" cta="Идоракунӣ" onClick={() => navigate("/contracts")} />
        </SmartCard>
      </section>

      {/* ============ ROW 5: Library / Dormitory / Announcements / Audit logs ============ */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* 13. Library */}
        <SmartCard number={13} title="Китобхона" className="lg:col-span-3">
          <ModuleCount value={counts?.books ?? 0} label="китоб" cta="Дидан" onClick={() => navigate("/library")} />
        </SmartCard>

        {/* 14. Dormitory */}
        <SmartCard number={14} title="Хобгоҳ" className="lg:col-span-3">
          <ModuleCount value={counts?.dorms ?? 0} label="ҷой" cta="Идоракунӣ" onClick={() => navigate("/dormitory")} />
        </SmartCard>

        {/* 15. Announcements */}
        <SmartCard
          number={15}
          title="Эълонҳо"
          flush
          className="lg:col-span-3"
          action={
            <button className="smart-btn smart-btn-primary" onClick={() => navigate("/announcements")}>
              <Plus className="h-3.5 w-3.5" />
              Нав
            </button>
          }
        >
          <ul className="divide-y divide-[hsl(var(--sm-divider))]">
            {announcements.length === 0 ? (
              <li className="px-4 py-6 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">
                {loading ? "Бор шуда..." : "Эълон нест"}
              </li>
            ) : (
              announcements.map((a) => (
                <li key={a.id} className="px-4 py-2.5">
                  <div className="line-clamp-1 text-[13px] font-medium text-[hsl(var(--sm-text))]">{a.title}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[hsl(var(--sm-text-muted))]">
                    <SmartBadge variant="info">{a.category ?? "umumi"}</SmartBadge>
                    <span>{new Date(a.created_at).toLocaleDateString("ru-RU")}</span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </SmartCard>

        {/* 16. Audit Logs */}
        <SmartCard
          number={16}
          title="Audit Logs"
          flush
          className="lg:col-span-3"
          action={<button className="smart-btn-ghost smart-btn" onClick={() => navigate("/admin/audit-logs")}>Ҳама</button>}
        >
          <ul className="divide-y divide-[hsl(var(--sm-divider))]">
            {auditRows.length === 0 ? (
              <li className="px-4 py-6 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">
                {loading ? "Бор шуда..." : "Лог нест"}
              </li>
            ) : (
              auditRows.map((a) => (
                <li key={a.id} className="px-4 py-2.5">
                  <div className="line-clamp-1 text-[13px] font-medium text-[hsl(var(--sm-text))]">{a.action}</div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-[hsl(var(--sm-text-muted))]">
                    <span className="truncate">{a.actor} → {a.entity_type}</span>
                    <span className="shrink-0 font-mono">{new Date(a.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </SmartCard>
      </section>
    </SmartShell>
  );
}

// ==================== Helper ====================
function ModuleCount({
  value, label, cta, onClick,
}: { value: number; label: string; cta: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="text-[28px] font-bold leading-none tabular-nums text-[hsl(var(--sm-text))]">
          {value.toLocaleString("ru-RU")}
        </div>
        <div className="mt-1 text-[12px] text-[hsl(var(--sm-text-muted))]">{label}</div>
      </div>
      <button className="smart-btn smart-btn-ghost" onClick={onClick}>
        {cta} →
      </button>
    </div>
  );
}
