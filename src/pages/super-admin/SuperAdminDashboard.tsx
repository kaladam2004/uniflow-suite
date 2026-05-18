import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Users,
  Network,
  Building2,
  GraduationCap,
  Users2,
  Presentation,
  GanttChartSquare,
  UserPlus,
  Plus,
  Pencil,
  Trash2,
  Eye,
  ChevronRight,
  Activity,
  ShieldCheck,
  Zap,
  Globe,
  Database,
  Terminal,
  Bell,
  BookOpen,
  ClipboardList,
  Library,
  Bed,
  FileText,
} from "lucide-react";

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

import { useTranslation } from "react-i18next";

// ==================== Page ====================
export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();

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

        // Recent users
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
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const p = profilesData?.find((x: any) => x.user_id === uid);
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

        // Faculty tree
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
              return { faculty: f.name_tg, departments: dCount ?? 0, groups: gCount ?? 0, students: sCount ?? 0 };
            })
          );
          if (!cancelled) setFacultyTree(tree);
        }

        // Announcements
        const { data: annData } = await supabase
          .from("announcements")
          .select("id, title, category, created_at")
          .order("created_at", { ascending: false })
          .limit(5);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (!cancelled && annData) setAnnouncements(annData as any);

        // Audit logs
        const { data: auditData } = await supabase
          .from("audit_logs")
          .select("id, actor_id, action, entity_type, created_at")
          .order("created_at", { ascending: false })
          .limit(5);
        if (auditData) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const actorIds = Array.from(new Set((auditData as any[]).map((a) => a.actor_id).filter(Boolean)));
          const { data: actorProfiles } = actorIds.length
            ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", actorIds)
            : { data: [] as { user_id: string; first_name: string | null; last_name: string | null }[] };
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const rows: AuditRow[] = (auditData as any[]).map((a) => {
            const p = actorProfiles?.find((x) => x.user_id === a.actor_id);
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
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* System Status Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/20 text-primary ring-1 ring-primary/30">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-primary-foreground/60 text-[10px] font-black uppercase tracking-[0.2em]">
                  <Activity className="h-3 w-3 text-emerald-400 animate-pulse" />
                  {t('superAdmin.systemVersion')}
                </div>
                <h1 className="text-3xl font-black tracking-tight">{t('superAdmin.title')}</h1>
              </div>
            </div>
            <p className="text-slate-400 text-sm font-medium max-w-lg leading-relaxed">
              {t('superAdmin.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button className="premium-btn-primary rounded-xl" onClick={() => navigate("/super-admin/users")}>
              <UserPlus className="h-4 w-4 mr-2" />
              {t('superAdmin.newOperator')}
            </Button>
            <Button variant="outline" className="bg-white/5 border-white/10 hover:bg-white/10 text-white rounded-xl">
              <Terminal className="h-4 w-4 mr-2" />
              {t('superAdmin.systemLogs')}
            </Button>
          </div>
        </div>
        
        {/* Dynamic Background Elements */}
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Database className="h-48 w-48 text-primary" />
        </div>
      </div>

      {/* Primary Infrastructure Grid */}
      <EightBlockGrid>
        <PremiumCard title={t('superAdmin.statStudents')} icon={GraduationCap} iconColor="text-blue-500" className="bg-blue-50/20 border-blue-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.students.toLocaleString()}</span>
            <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">{t('status.active').toUpperCase()}</Badge>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statTeachers')} icon={Users} iconColor="text-violet-500" className="bg-violet-50/20 border-violet-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.teachers.toLocaleString()}</span>
            <Badge className="bg-violet-500/10 text-violet-600 border-violet-200">STAFF</Badge>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statDepartments')} icon={Network} iconColor="text-amber-500" className="bg-amber-50/20 border-amber-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.departments.toLocaleString()}</span>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statFaculties')} icon={Building2} iconColor="text-rose-500" className="bg-rose-50/20 border-rose-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.faculties.toLocaleString()}</span>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statGroups')} icon={Users2} iconColor="text-emerald-500" className="bg-emerald-50/20 border-emerald-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.groups.toLocaleString()}</span>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statExams')} icon={GanttChartSquare} iconColor="text-orange-500" className="bg-orange-50/20 border-orange-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.exams.toLocaleString()}</span>
            <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">{t('status.active').toUpperCase()}</Badge>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statAuditLogs')} icon={Activity} iconColor="text-slate-500" className="bg-slate-50/50 border-slate-200/50">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.audit.toLocaleString()}</span>
          </div>
        </PremiumCard>

        <PremiumCard title={t('superAdmin.statTotalUsers')} icon={UserPlus} iconColor="text-indigo-500" className="bg-indigo-50/20 border-indigo-100/30">
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black tabular-nums">{loading ? <Skeleton className="h-10 w-16" /> : counts?.users.toLocaleString()}</span>
            <Badge className="bg-indigo-500 text-white animate-pulse">LIVE</Badge>
          </div>
        </PremiumCard>
      </EightBlockGrid>

      {/* Operational Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* User Management Table */}
        <PremiumCard
          title={t('superAdmin.recentUsers')}
          description={t('superAdmin.recentUsersDesc')}
          icon={Users}
          className="lg:col-span-8 p-0 overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" onClick={() => navigate("/super-admin/users")} className="text-xs font-bold text-primary">
              {t('common.all')} <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th>{t('superAdmin.tableUser')}</th>
                  <th>{t('superAdmin.tableEmail')}</th>
                  <th>{t('superAdmin.tableRole')}</th>
                  <th>{t('superAdmin.tableStatus')}</th>
                  <th className="text-right">{t('superAdmin.tableAction')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td><Skeleton className="h-4 w-48" /></td>
                      <td><Skeleton className="h-4 w-32" /></td>
                      <td><Skeleton className="h-4 w-20" /></td>
                      <td><Skeleton className="h-4 w-16" /></td>
                      <td className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></td>
                    </tr>
                  ))
                ) : recentUsers.map((r) => (
                  <tr key={r.user_id}>
                    <td>
                      <div className="font-bold text-slate-800">{r.full_name}</div>
                    </td>
                    <td className="text-xs text-muted-foreground font-medium">{r.email}</td>
                    <td>
                      <Badge variant="outline" className="bg-slate-50 text-slate-600 font-bold text-[10px] tracking-widest border-slate-200">
                        {r.role.toUpperCase()}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <div className={cn("h-1.5 w-1.5 rounded-full", r.status === "active" ? "bg-emerald-500" : "bg-slate-300")} />
                        <span className="text-[11px] font-bold text-slate-500">{r.status === "active" ? t('superAdmin.statusActive') : r.status === "inactive" ? t('superAdmin.statusInactive') : r.status}</span>
                      </div>
                    </td>
                    <td className="text-right">
                       <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary">
                         <Pencil className="h-4 w-4" />
                       </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PremiumCard>

        {/* Global News & Announcements */}
        <PremiumCard
          title={t('superAdmin.announcements')}
          description={t('superAdmin.announcementsDesc')}
          icon={Bell}
          className="lg:col-span-4 p-0 overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" onClick={() => navigate("/super-admin/announcements")} className="h-8 w-8 p-0">
               <Plus className="h-4 w-4" />
            </Button>
          }
        >
          <div className="divide-y divide-border">
            {loading ? (
               Array.from({ length: 4 }).map((_, i) => (
                 <div key={i} className="p-4 space-y-2">
                   <Skeleton className="h-4 w-full" />
                   <Skeleton className="h-3 w-24" />
                 </div>
               ))
            ) : announcements.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground text-sm font-medium">{t('superAdmin.noAnnouncements')}</div>
            ) : announcements.map((a) => (
              <div key={a.id} className="p-4 hover:bg-slate-50/50 transition-colors group cursor-pointer">
                <h4 className="text-sm font-bold text-slate-700 line-clamp-1 group-hover:text-primary transition-colors">{a.title}</h4>
                <div className="flex items-center justify-between mt-2">
                   <Badge variant="secondary" className="text-[9px] font-black tracking-tighter uppercase px-1.5 bg-slate-100">
                     {a.category || t('superAdmin.categoryGeneral')}
                   </Badge>
                   <span className="text-[10px] font-bold text-slate-400">{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </PremiumCard>
      </div>

      {/* Module Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <OperationalTile title={t('superAdmin.loads')} count={counts?.assignments} icon={BookOpen} color="blue" onClick={() => navigate("/super-admin/journal")} />
        <PremiumCard title={t('superAdmin.programs')} icon={FileText} className="p-4 bg-violet-50/30 border-violet-100">
           <div className="flex items-center justify-between">
              <span className="text-3xl font-black">{counts?.syllabi}</span>
              <Button size="sm" variant="ghost" onClick={() => navigate("/super-admin/syllabus")} className="text-violet-600 font-bold h-7 px-2">{t('superAdmin.open')}</Button>
           </div>
        </PremiumCard>
        <OperationalTile title={t('superAdmin.homework')} count={counts?.homework} icon={ClipboardList} color="emerald" onClick={() => navigate("/super-admin/homework")} />
        <OperationalTile title={t('superAdmin.sessions')} count={counts?.schedules} icon={Zap} color="orange" onClick={() => navigate("/super-admin/schedule")} />
      </div>

      {/* System Infrastructure Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         <PremiumCard title={t('superAdmin.orgStructure')} icon={Globe} className="p-4 space-y-4">
            <div className="space-y-3">
               {facultyTree.slice(0, 4).map((f, i) => (
                 <div key={i} className="flex flex-col gap-1 p-2 rounded-lg bg-slate-50/50 border border-slate-100">
                    <div className="flex justify-between items-center">
                       <span className="text-xs font-bold text-slate-700">{f.faculty}</span>
                       <Badge variant="outline" className="text-[10px] font-black">{f.departments} {t('superAdmin.deptAbbr')}</Badge>
                    </div>
                    <div className="text-[10px] font-medium text-slate-400">{f.groups} {t('nav.groups')} · {f.students} {t('nav.students')}</div>
                 </div>
               ))}
            </div>
            <Button variant="ghost" size="sm" className="w-full text-[10px] font-black tracking-widest text-slate-400 uppercase hover:text-primary transition-colors">
               {t('superAdmin.fullStructureMap')} <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
         </PremiumCard>

         <PremiumCard title={t('superAdmin.auditStream')} icon={Terminal} className="lg:col-span-2 p-0 overflow-hidden">
            <div className="overflow-x-auto">
               <table className="smart-table">
                  <thead>
                     <tr>
                        <th>{t('superAdmin.tableActor')}</th>
                        <th>{t('superAdmin.tableActionCol')}</th>
                        <th>{t('superAdmin.tableEntity')}</th>
                        <th className="text-right">{t('superAdmin.tableTime')}</th>
                     </tr>
                  </thead>
                  <tbody>
                     {auditRows.map((a) => (
                       <tr key={a.id} className="text-xs">
                          <td className="font-bold text-slate-700">{a.actor}</td>
                          <td>
                             <Badge className="bg-slate-100 text-slate-600 border-none font-bold text-[9px]">{a.action}</Badge>
                          </td>
                          <td className="font-mono text-slate-400 uppercase tracking-tighter">{a.entity_type}</td>
                          <td className="text-right text-slate-500 font-mono">
                             {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                       </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </PremiumCard>
      </div>
    </div>
  );
}

function OperationalTile({ title, count, icon: Icon, color, onClick }: any) {
  const colors: any = {
    blue: "bg-blue-50 border-blue-100 text-blue-600",
    violet: "bg-violet-50 border-violet-100 text-violet-600",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-600",
    orange: "bg-orange-50 border-orange-100 text-orange-600",
  };
  return (
    <PremiumCard title={title} icon={Icon} className={cn("p-4 transition-all hover:scale-[1.02] cursor-pointer", colors[color])} onClick={onClick}>
       <div className="flex items-center justify-between">
          <span className="text-3xl font-black">{count || 0}</span>
          <ChevronRight className="h-5 w-5 opacity-40" />
       </div>
    </PremiumCard>
  );
}

function ModuleCount({ value, label, cta, onClick }: { value: number; label: string; cta: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="text-[28px] font-bold leading-none tabular-nums text-[hsl(var(--sm-text))]">
          {value.toLocaleString("ru-RU")}
        </div>
        <div className="mt-1 text-[12px] text-[hsl(var(--sm-text-muted))]">{label}</div>
      </div>
      <button className="smart-btn smart-btn-ghost" onClick={onClick}>{cta} →</button>
    </div>
  );
}
