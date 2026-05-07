import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Building2,
  Users2,
  GraduationCap,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  ChevronRight,
  Sparkles,
  Receipt,
  ClipboardCheck,
  Megaphone,
  Layers,
  FileText,
  Calendar,
  ArrowUpRight,
  ScrollText,
  Zap,
  Activity,
  Clock,
  Settings
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";

interface FacultyInfo { id: string; name: string; code: string }

interface Counts {
  departments: number;
  groups: number;
  students: number;
  teachers: number;
  pendingContracts: number;
  riskAlerts: number;
  curriculum: number;
  exams: number;
  attendance: string;
}

interface DepartmentRow {
  id: string;
  name: string;
  code: string;
  studentCount: number;
  teacherCount: number;
}

interface GroupPerf {
  id: string;
  name: string;
  course: number;
  students: number;
  avgGpa: number | null;
}

export default function DeanDashboard() {
  const { roles, profile } = useAuth();
  const navigate = useNavigate();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [faculty, setFaculty] = useState<FacultyInfo | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [groupPerf, setGroupPerf] = useState<GroupPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: fac } = await supabase
          .from("faculties").select("id, name_tg, code")
          .eq("id", facultyId).maybeSingle();

        const [
          { count: depCount }, { count: grpCount }, { count: stuCount },
          { count: teaCount }, { count: pendingC }, { count: riskC },
          { count: curC },    { count: examC },
        ] = await Promise.all([
          supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
          supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId),
          supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId),
          supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId),
          supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
          supabase.from("exams").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", facultyId),
        ]);

        // Calculate actual attendance
        const { data: attendanceData } = await supabase
          .from("attendance")
          .select("status, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId);
        
        let attendanceRate = "—";
        if (attendanceData && attendanceData.length > 0) {
          const present = attendanceData.filter(a => a.status === "present").length;
          attendanceRate = ((present / attendanceData.length) * 100).toFixed(1) + "%";
        }

        const { data: deps } = await supabase.from("departments").select("id, name_tg, code").eq("faculty_id", facultyId).is("deleted_at", null).limit(10);
        const depRows: DepartmentRow[] = await Promise.all(
          (deps ?? []).map(async (d) => {
            const [{ count: sc }, { count: tc }] = await Promise.all([
              supabase.from("students").select("*", { count: "exact", head: true }).eq("department_id", d.id),
              supabase.from("teacher_profiles").select("*", { count: "exact", head: true }).eq("department_id", d.id),
            ]);
            return { id: d.id, name: d.name_tg, code: d.code, studentCount: sc ?? 0, teacherCount: tc ?? 0 };
          })
        );

        const { data: grps } = await supabase.from("groups").select("id, name, course").eq("faculty_id", facultyId).is("deleted_at", null).limit(10);
        const groupRows: GroupPerf[] = await Promise.all(
          (grps ?? []).map(async (g) => {
            const { data: students } = await supabase.from("students").select("id").eq("group_id", g.id);
            const studentIds = (students ?? []).map((s) => s.id);
            let avgGpa: number | null = null;
            if (studentIds.length > 0) {
              const { data: results } = await supabase.from("final_results").select("final_score").in("student_id", studentIds);
              const valid = (results ?? []).filter((r) => r.final_score != null);
              if (valid.length > 0)
                avgGpa = valid.reduce((acc, r) => acc + Number(r.final_score), 0) / valid.length;
            }
            return { id: g.id, name: g.name, course: g.course, students: studentIds.length, avgGpa };
          })
        );

        if (cancelled) return;
        setFaculty(fac ? { id: fac.id, name: fac.name_tg, code: fac.code } : null);
        setCounts({ 
          departments: depCount ?? 0, 
          groups: grpCount ?? 0, 
          students: stuCount ?? 0, 
          teachers: teaCount ?? 0, 
          pendingContracts: pendingC ?? 0, 
          riskAlerts: riskC ?? 0, 
          curriculum: curC ?? 0, 
          exams: examC ?? 0,
          attendance: attendanceRate
        });
        setDepartments(depRows);
        setGroupPerf(groupRows.sort((a, b) => (b.avgGpa ?? 0) - (a.avgGpa ?? 0)));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facultyId]);

  if (!facultyId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="p-10 rounded-[40px] bg-white shadow-2xl text-center space-y-6 max-w-md border border-slate-100">
          <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Факултет таъин нашудааст</h2>
          <p className="text-slate-500 font-medium leading-relaxed">
            Шумо ҳамчун декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
          </p>
        </div>
      </div>
    );
  }

  const mainStats = [
    { label: "Донишҷӯён", value: counts?.students, icon: GraduationCap, color: "from-indigo-600 to-violet-600", subtitle: "Глобалӣ" },
    { label: "Гурӯҳҳо", value: counts?.groups, icon: Users2, color: "from-emerald-500 to-teal-600", subtitle: "Фаъол" },
    { label: "Кафедраҳо", value: counts?.departments, icon: Building2, color: "from-blue-500 to-indigo-600", subtitle: "Кадрӣ" },
    { label: "Давомот", value: counts?.attendance || "—", icon: Activity, color: "from-rose-500 to-pink-600", subtitle: "Миёна" },
  ];

  return (
    <div className="space-y-10 pb-20">
      {/* ── Header Section ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-500">
             <div className="w-8 h-[2px] bg-indigo-500" />
             Faculty Command Center
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? `Хуш омадед, ${profile.first_name}` : "Деканат"}
          </h1>
          <p className="text-slate-400 font-medium text-lg">
            {faculty?.name || "Мудирияти факултет"} · {faculty?.code}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild className="h-12 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 gap-2 font-black">
            <Link to="/dean/approvals">
              <ClipboardCheck className="h-5 w-5" />
              Тасдиқҳо {counts?.pendingContracts ? `(${counts.pendingContracts})` : ""}
            </Link>
          </Button>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <PremiumCard className="group h-44 border-none shadow-2xl shadow-slate-200/40 cursor-default">
                <div className="flex justify-between items-start">
                  <div className={`w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center group-hover:scale-110 transition-transform duration-500`}>
                    <Icon className="h-6 w-6 text-slate-600" />
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="text-3xl font-black text-slate-900 leading-none">
                    {loading ? <Skeleton className="h-8 w-16" /> : stat.value}
                  </h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">{stat.label}</p>
                  <p className="text-xs font-bold text-slate-500 mt-1">{stat.subtitle}</p>
                </div>
              </PremiumCard>
            </motion.div>
          );
        })}
      </div>

      {/* ── Secondary Stats (Alerts) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <AlertCard 
            label="Шартномаҳо" 
            value={counts?.pendingContracts} 
            icon={Receipt} 
            color="amber" 
            loading={loading}
            subtitle="Дар интизори тасдиқ"
            pulse={!!counts?.pendingContracts}
            onClick={() => navigate("/dean/approvals")}
          />
          <AlertCard 
            label="Хатарҳо" 
            value={counts?.riskAlerts} 
            icon={AlertTriangle} 
            color="rose" 
            loading={loading}
            subtitle="Диққати фаврӣ!"
            pulse={!!counts?.riskAlerts}
            onClick={() => navigate("/dean/blocked")}
          />
          <AlertCard 
            label="Нақшаи таълим" 
            value={counts?.curriculum} 
            icon={FileText} 
            color="indigo" 
            loading={loading}
            subtitle="Нақшаҳои тасдиқшуда"
            onClick={() => navigate("/dean/curriculum")}
          />
          <AlertCard 
            label="Имтиҳонҳо" 
            value={counts?.exams} 
            icon={Calendar} 
            color="emerald" 
            loading={loading}
            subtitle="Ҷадвали фаъол"
            onClick={() => navigate("/dean/exams")}
          />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Departments Table */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
            <div className="p-6 border-b border-slate-50 flex items-center justify-between">
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                   <Building2 className="h-5 w-5 text-indigo-600" />
                 </div>
                 <h3 className="font-black text-slate-800 tracking-tight">Кафедраҳои факултет</h3>
               </div>
               <Button variant="ghost" asChild className="rounded-xl font-bold text-indigo-600 hover:bg-indigo-50">
                 <Link to="/dean/departments">Ҳамааш <ChevronRight className="ml-2 h-4 w-4" /></Link>
               </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="py-4 px-6 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Рамз</th>
                    <th className="py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Номи кафедра</th>
                    <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Дон.</th>
                    <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Ом.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-6 w-full" /></td></tr>
                    ))
                  ) : (
                    departments.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="py-4 px-6 font-black text-xs text-slate-400 tracking-widest">{d.code}</td>
                        <td className="py-4 font-bold text-slate-800 text-sm">{d.name}</td>
                        <td className="py-4 text-center">
                          <Badge variant="secondary" className="rounded-lg bg-indigo-50 text-indigo-600 border-none font-black">{d.studentCount}</Badge>
                        </td>
                        <td className="py-4 text-center">
                          <Badge variant="secondary" className="rounded-lg bg-emerald-50 text-emerald-600 border-none font-black">{d.teacherCount}</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PremiumCard>

          {/* Top Groups (Performance) */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
            <div className="p-6 border-b border-slate-50 flex items-center justify-between">
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                   <TrendingUp className="h-5 w-5 text-emerald-600" />
                 </div>
                 <h3 className="font-black text-slate-800 tracking-tight">Топ-гурӯҳҳо (GPA)</h3>
               </div>
               <Button variant="ghost" asChild className="rounded-xl font-bold text-emerald-600 hover:bg-emerald-50">
                 <Link to="/dean/performance">Таҳлил <ChevronRight className="ml-2 h-4 w-4" /></Link>
               </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="py-4 px-6 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Гурӯҳ</th>
                    <th className="py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Курс</th>
                    <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Дон.</th>
                    <th className="py-4 text-right px-6 text-[10px] font-black uppercase tracking-widest text-slate-400">GPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-6 w-full" /></td></tr>
                    ))
                  ) : (
                    groupPerf.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="py-4 px-6 font-bold text-slate-800 text-sm">{g.name}</td>
                        <td className="py-4 font-black text-[10px] text-slate-400 uppercase tracking-widest">{g.course}-курс</td>
                        <td className="py-4 text-center">
                          <Badge variant="secondary" className="rounded-lg bg-slate-100 text-slate-600 border-none font-black">{g.students}</Badge>
                        </td>
                        <td className="py-4 text-right px-6">
                           <div className={cn(
                              "inline-flex items-center justify-center h-8 px-4 rounded-xl font-black text-xs",
                              (g.avgGpa || 0) >= 76 ? "bg-emerald-50 text-emerald-600" :
                              (g.avgGpa || 0) >= 70 ? "bg-blue-50 text-blue-600" :
                              "bg-amber-50 text-amber-600",
                            )}>
                              {g.avgGpa ? g.avgGpa.toFixed(1) : "—"}
                            </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </div>

        {/* ── Side Actions ── */}
        <div className="space-y-8">
           <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />
             <div className="relative z-10">
               <div className="flex items-center gap-3 mb-6">
                 <div className="p-2 bg-white/10 rounded-xl">
                   <Zap className="h-5 w-5 text-indigo-400" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">Амалҳои зуд</h3>
               </div>
               <div className="space-y-4">
                 <QuickAction label="Донишҷӯён" icon={GraduationCap} onClick={() => navigate("/dean/students")} />
                 <QuickAction label="Омӯзгорон" icon={BookOpen} onClick={() => navigate("/dean/teachers")} />
                 <QuickAction label="Нақшаи таълимӣ" icon={FileText} onClick={() => navigate("/dean/curriculum")} />
                 <QuickAction label="Ҷадвали дарсӣ" icon={Calendar} onClick={() => navigate("/dean/schedule")} />
                 <QuickAction label="Фармонҳо ва эълонҳо" icon={ScrollText} onClick={() => navigate("/dean/orders")} />
                 <QuickAction label="Кураторон" icon={Users2} onClick={() => navigate("/dean/curators")} />
               </div>
             </div>
          </PremiumCard>

          <PremiumCard className="bg-indigo-600 text-white border-none shadow-2xl relative overflow-hidden">
             <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
             <div className="relative z-10 flex flex-col items-center text-center p-4">
               <div className="w-16 h-16 rounded-[25px] bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/20">
                 <Sparkles className="h-8 w-8 text-white" />
               </div>
               <h4 className="text-xl font-black mb-2 leading-tight">AI Dean's Assistant</h4>
               <p className="text-indigo-100/60 text-xs font-medium mb-8 leading-relaxed">
                 AI муайян кард, ки 8% донишҷӯён дар хатари хориҷшавӣ қарор доранд.
               </p>
               <Button asChild className="w-full h-12 bg-white text-indigo-600 hover:bg-white/90 rounded-2xl font-black shadow-xl">
                 <Link to="/dean/ai-assistant">Таҳлили AI <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
               </Button>
             </div>
          </PremiumCard>
        </div>
      </div>
    </div>
  );
}

function AlertCard({ label, value, icon: Icon, color, loading, subtitle, pulse, onClick }: any) {
  const colors: any = {
    amber: "text-amber-600 bg-amber-50 border-amber-100",
    rose: "text-rose-600 bg-rose-50 border-rose-100",
    indigo: "text-indigo-600 bg-indigo-50 border-indigo-100",
    emerald: "text-emerald-600 bg-emerald-50 border-emerald-100",
  };

  return (
    <PremiumCard 
      onClick={onClick}
      className={cn(
        "p-5 border-none shadow-xl shadow-slate-200/30 transition-all active:scale-95", 
        onClick && "cursor-pointer hover:shadow-2xl hover:-translate-y-1",
        colors[color]
      )}
    >
      <div className="flex justify-between items-start">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest opacity-60">{label}</p>
          <p className="text-3xl font-black mt-1">
            {loading ? <Skeleton className="h-8 w-12" /> : (value ?? 0)}
          </p>
        </div>
        <div className={cn("p-2 rounded-xl bg-white/50 backdrop-blur-sm shadow-inner", pulse && "animate-pulse")}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="text-[10px] font-bold mt-3 uppercase tracking-tighter opacity-50">{subtitle}</p>
    </PremiumCard>
  );
}

function QuickAction({ label, icon: Icon, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors border border-white/5 group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
          <Icon className="h-5 w-5 text-indigo-400" />
        </div>
        <span className="text-sm font-bold text-indigo-100">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-white transition-colors" />
    </button>
  );
}
