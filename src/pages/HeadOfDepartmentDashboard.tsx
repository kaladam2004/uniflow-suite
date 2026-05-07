import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  BookOpen,
  Award,
  TrendingUp,
  Calendar,
  FileText,
  Target,
  BarChart3,
  ChevronRight,
  Sparkles,
  ArrowUpRight,
  GraduationCap,
  Clock,
  Briefcase
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function HeadOfDepartmentDashboard() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const navigate = useNavigate();

  // Get department info from roles
  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  const { data: stats, isLoading } = useQuery({
    queryKey: ["head-of-department-stats", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const [
        { count: departmentTeachers },
        { count: departmentSubjects },
        { data: departmentStudents },
        { data: schedules },
        { data: ratingsData },
      ] = await Promise.all([
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("department_id", departmentId),
        supabase.from("subjects").select("*", { count: "exact", head: true }).eq("department_id", departmentId),
        supabase.from("students").select("id").eq("faculty_id", facultyId ?? ""),
        supabase.from("schedule_lessons").select("id"),
        supabase.from("final_results").select("final_score").not("final_score", "is", null).limit(1000),
      ]);

      const scores = (ratingsData ?? []).map((r: any) => Number(r.final_score)).filter((n) => !isNaN(n));
      const avgPerformance = scores.length
        ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
        : 0;
      const passRate = scores.length
        ? Math.round((scores.filter((s) => s >= 50).length / scores.length) * 100)
        : 0;
      const excellenceRate = scores.length
        ? Math.round((scores.filter((s) => s >= 76).length / scores.length) * 100)
        : 0;

      return {
        departmentTeachers: departmentTeachers || 0,
        departmentSubjects: departmentSubjects || 0,
        departmentStudents: departmentStudents?.length || 0,
        totalSchedules: schedules?.length || 0,
        avgPerformance,
        passRate,
        excellenceRate,
      };
    }
  });

  const dashboardStats = [
    {
      title: "Омӯзгорон",
      value: stats?.departmentTeachers || 0,
      icon: Users,
      tone: "blue",
      desc: "Ҳайати таълимӣ"
    },
    {
      title: "Фанҳо",
      value: stats?.departmentSubjects || 0,
      icon: BookOpen,
      tone: "green",
      desc: "Барномаи таълимӣ"
    },
    {
      title: "Донишҷӯён",
      value: stats?.departmentStudents || 0,
      icon: GraduationCap,
      tone: "violet",
      desc: "Контингенти умумӣ"
    },
    {
      title: "Ҷадвали дарс",
      value: stats?.totalSchedules || 0,
      icon: Calendar,
      tone: "amber",
      desc: "Машғулиятҳо"
    }
  ];

  const quickActions = [
    {
      title: "Идоракунии омӯзгорон",
      desc: "Рӯйхат ва сарбории таълимӣ",
      path: "/department/teachers",
      icon: Briefcase,
      tone: "blue"
    },
    {
      title: "Идоракунии фанҳо",
      desc: "Барномаҳо ва силлабусҳо",
      path: "/department/subjects",
      icon: BookOpen,
      tone: "green"
    },
    {
      title: "Ҷадвали кафедра",
      desc: "Танзими дарсҳои кафедра",
      path: "/department/schedule",
      icon: Calendar,
      tone: "amber"
    },
    {
      title: "Ҳисоботҳо",
      desc: "Таҳлили фаъолияти кафедра",
      path: "/department/reports",
      icon: BarChart3,
      tone: "violet"
    }
  ];

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Welcome Header ─────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
           <div className="space-y-2">
              <div className="premium-eyebrow">
                 <Sparkles className="h-3 w-3 mr-1 text-primary animate-pulse" />
                 Системаи идоракунии кафедра
              </div>
              <h1 className="premium-h1">Салом, Мудири гиромӣ!</h1>
              <p className="premium-subtitle">Хуш омадед ба панели идоракунии кафедра. Вазъияти кунунии таълимро назорат кунед.</p>
           </div>

           <div className="flex items-center gap-2 p-1.5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm shrink-0">
              <div className="flex items-center gap-2 px-4 py-2 bg-white/60 rounded-xl text-xs font-black text-slate-600">
                 <Clock className="h-3.5 w-3.5 text-primary" />
                 {new Date().toLocaleDateString('tg-TJ', { weekday: 'long', day: 'numeric', month: 'long' })}
              </div>
           </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           {dashboardStats.map((stat, idx) => (
              <div key={stat.title} className="premium-card p-6 group hover:border-primary/20 hover:shadow-2xl transition-all hover:-translate-y-1 relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                    <stat.icon className="h-16 w-16 text-primary" />
                 </div>
                 
                 <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center mb-5 shadow-lg",
                    stat.tone === "blue" ? "bg-blue-500 text-white shadow-blue-500/20" :
                    stat.tone === "green" ? "bg-emerald-500 text-white shadow-emerald-500/20" :
                    stat.tone === "violet" ? "bg-violet-500 text-white shadow-violet-500/20" :
                    "bg-amber-500 text-white shadow-amber-500/20"
                 )}>
                    <stat.icon className="h-6 w-6" />
                 </div>

                 <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">{stat.title}</p>
                    <div className="flex items-baseline gap-2">
                       <h3 className="text-3xl font-black tracking-tight">{isLoading ? <Skeleton className="h-8 w-16" /> : stat.value}</h3>
                       <ArrowUpRight className="h-4 w-4 text-emerald-500 opacity-0 group-hover:opacity-100 transition-all" />
                    </div>
                    <p className="text-[11px] font-medium text-slate-400">{stat.desc}</p>
                 </div>
              </div>
           ))}
        </div>

        {/* quick actions grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
           {/* Actions */}
           <div className="space-y-6">
              <div className="flex items-center justify-between px-2">
                 <h3 className="font-black text-sm uppercase tracking-widest text-slate-700 flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    Дастрасии фаврӣ
                 </h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 {quickActions.map((action) => (
                    <button 
                       key={action.title}
                       onClick={() => navigate(action.path)}
                       className="premium-card p-5 text-left group hover:border-primary/40 hover:shadow-xl transition-all active:scale-[0.98]"
                    >
                       <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110",
                          action.tone === "blue" ? "bg-blue-50 text-blue-600" :
                          action.tone === "green" ? "bg-emerald-50 text-emerald-600" :
                          action.tone === "amber" ? "bg-amber-50 text-amber-600" :
                          "bg-violet-50 text-violet-600"
                       )}>
                          <action.icon className="h-5 w-5" />
                       </div>
                       <h4 className="font-bold text-sm mb-1 group-hover:text-primary transition-colors">{action.title}</h4>
                       <p className="text-[10px] text-muted-foreground font-medium leading-relaxed">{action.desc}</p>
                       <div className="mt-4 flex items-center text-[9px] font-black uppercase tracking-tighter text-primary opacity-0 group-hover:opacity-100 transition-all">
                          Гузаштан <ChevronRight className="h-3 w-3 ml-1" />
                       </div>
                    </button>
                 ))}
              </div>
           </div>

           {/* performance chart mock */}
           <div className="space-y-6">
              <div className="flex items-center justify-between px-2">
                 <h3 className="font-black text-sm uppercase tracking-widest text-slate-700 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    Нишондиҳандаҳо
                 </h3>
              </div>

              <div className="premium-card p-6 h-full min-h-[300px] flex flex-col justify-between">
                 <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-500">Миёнаи GPA-и кафедра</p>
                    <div className="flex items-end gap-3">
                       <h2 className="text-5xl font-black text-primary tracking-tighter">{isLoading ? <Skeleton className="h-12 w-24" /> : (stats?.avgPerformance ?? 0)}</h2>
                    </div>
                 </div>

                 <div className="space-y-4">
                    <div className="space-y-2">
                       <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
                          <span>Дараҷаи муваффақият</span>
                          <span>{stats?.passRate ?? 0}%</span>
                       </div>
                       <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full shadow-lg shadow-primary/20 transition-all" style={{ width: `${stats?.passRate ?? 0}%` }} />
                       </div>
                    </div>

                    <div className="space-y-2">
                       <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
                          <span>Сатҳи аъло (≥76)</span>
                          <span>{stats?.excellenceRate ?? 0}%</span>
                       </div>
                       <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full shadow-lg shadow-emerald-500/20 transition-all" style={{ width: `${stats?.excellenceRate ?? 0}%` }} />
                       </div>
                    </div>
                 </div>

                 <div className="pt-6 border-t border-slate-50">
                    <div className="flex items-center gap-3">
                       <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                          <BarChart3 className="h-4 w-4" />
                       </div>
                       <p className="text-[10px] font-medium text-slate-500 leading-tight">
                          Нишондиҳандаҳои воқеӣ дар асоси натиҷаҳои ниҳоии донишҷӯён.
                       </p>
                    </div>
                 </div>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}