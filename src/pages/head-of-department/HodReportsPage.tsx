import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  BarChart3, Users, BookOpen, Clock, TrendingUp, 
  Target, Activity, Sparkles, Layers, ChevronRight, 
  ArrowUpRight, Info, Briefcase, GraduationCap, 
  PieChart, ShieldCheck
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function HodReportsPage() {
  const { user } = useAuth();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-reports", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  const { data: semester } = useQuery({
    queryKey: ["active-semester-hod-reports"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-reports-teachers", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, academic_degree, profile:profiles(first_name, last_name, avatar_url)")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const teacherIds = (teachers as any[]).map((t) => t.user_id);

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["hod-reports-loads", headRole?.department_id, semester?.id],
    enabled: !!semester && teacherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(
          "id, teacher_id, hours_per_week, status, subject:subjects(id, name_tg), group:groups(id, name)"
        )
        .eq("semester_id", semester!.id)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  const teacherRows = useMemo(() => {
    return (teachers as any[]).map((t) => {
      const tLoads = (loads as any[]).filter((l) => l.teacher_id === t.user_id);
      const subjectIds = new Set(tLoads.map((l) => l.subject?.id));
      const groupIds = new Set(tLoads.map((l) => l.group?.id));
      const totalHours = tLoads.reduce(
        (acc, l) => acc + (l.hours_per_week ?? 0),
        0
      );
      const activeLoads = tLoads.filter((l) => l.status === "active").length;
      return {
        id: t.user_id,
        profile: t.profile,
        name: `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim() || "—",
        degree: t.academic_degree,
        subjects: subjectIds.size,
        groups: groupIds.size,
        hours: totalHours,
        active: activeLoads,
        total: tLoads.length,
      };
    });
  }, [teachers, loads]);

  const totals = useMemo(() => {
    const subjectIds = new Set((loads as any[]).map((l) => l.subject?.id));
    const groupIds = new Set((loads as any[]).map((l) => l.group?.id));
    return {
      teachers: teachers.length,
      subjects: subjectIds.size,
      groups: groupIds.size,
      hours: (loads as any[]).reduce((acc, l) => acc + (l.hours_per_week ?? 0), 0),
    };
  }, [teachers, loads]);

  const semesterLabel =
    semester?.type === "autumn"
      ? "Семестри тирамоҳ"
      : semester?.type === "spring"
        ? "Семестри баҳор"
        : "Семестри тобистон";

  const degreeLabel: Record<string, string> = {
    professor: "Профессор",
    associate_professor: "Дотсент",
    senior_lecturer: "Ст. муаллим",
    lecturer: "Муаллим",
    assistant: "Ассистент",
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <BarChart3 className="h-3 w-3 mr-1" />
              Таҳлили фаъолият
            </div>
            <h1 className="premium-h1">Гузоришҳои кафедра</h1>
            <p className="premium-subtitle">Назорати сарбории таълимии омӯзгорон ва нишондиҳандаҳои кафедра.</p>
          </div>
          
          <div className="flex items-center gap-3 p-1.5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm shrink-0">
             <div className="flex items-center gap-2 px-4 py-2 bg-white/60 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                {semester ? semesterLabel : "Семестр муайян нест"}
             </div>
          </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-blue-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
                 <Briefcase className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : totals.teachers}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5">Омӯзгорон</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-emerald-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform">
                 <BookOpen className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : totals.subjects}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5">Фанҳо</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-violet-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:scale-110 transition-transform">
                 <Users className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : totals.groups}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5">Гурӯҳҳо</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-amber-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
                 <Clock className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : totals.hours}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5">Соат / ҳафта</p>
              </div>
           </div>
        </div>

        {/* ── Load Table ─────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                 <Layers className="h-4 w-4 text-primary" />
                 Гузориши боргузории таълимӣ
              </h3>
              <SmartBadge variant="indigo" className="text-[9px]">ФАКУЛТЕТИ ҶОРӢ</SmartBadge>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Омӯзгор</th>
                       <th>Дараҷа</th>
                       <th className="text-right">Фанҳо</th>
                       <th className="text-right">Гурӯҳҳо</th>
                       <th className="text-right">Соат/ҳ</th>
                       <th className="text-right">Ҳолати фаъол</th>
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 6 }).map((_, i) => (
                          <tr key={i}><td colSpan={6}><Skeleton className="h-14 w-full" /></td></tr>
                       ))
                    ) : teacherRows.length === 0 ? (
                       <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Омӯзгор ёфт нашуд</td></tr>
                    ) : (
                       teacherRows.map((row) => (
                          <tr key={row.id} className="group hover:bg-slate-50/50 transition-colors">
                             <td>
                                <div className="flex items-center gap-3">
                                   <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200">
                                      {row.profile?.avatar_url ? (
                                         <img src={row.profile.avatar_url} alt="" className="w-full h-full object-cover" />
                                      ) : (
                                         <Users className="h-4 w-4 text-slate-400" />
                                      )}
                                   </div>
                                   <span className="font-bold text-sm text-slate-800">{row.name}</span>
                                </div>
                             </td>
                             <td>
                                <SmartBadge variant="neutral" className="text-[9px] uppercase font-black">
                                   {degreeLabel[row.degree] ?? row.degree}
                                </SmartBadge>
                             </td>
                             <td className="text-right font-bold text-slate-600">{row.subjects}</td>
                             <td className="text-right font-bold text-slate-600">{row.groups}</td>
                             <td className="text-right font-black text-primary tabular-nums">{row.hours}</td>
                             <td className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                   <span className={cn(
                                      "text-xs font-black tabular-nums",
                                      row.active === row.total && row.total > 0 ? "text-emerald-500" : "text-slate-400"
                                   )}>
                                      {row.active}/{row.total}
                                   </span>
                                   <div className="w-16 h-1 bg-slate-100 rounded-full overflow-hidden">
                                      <div 
                                         className={cn(
                                            "h-full transition-all duration-1000",
                                            row.active === row.total && row.total > 0 ? "bg-emerald-500" : "bg-slate-300"
                                         )}
                                         style={{ width: `${(row.active / (row.total || 1)) * 100}%` }}
                                      />
                                   </div>
                                </div>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

        {/* ── Detailed Cards ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {teacherRows.map((row) => {
              const tLoads = (loads as any[]).filter((l) => l.teacher_id === row.id);
              return (
                 <div key={row.id} className="premium-card p-6 space-y-5 group hover:border-primary/20 transition-all relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                       <GraduationCap className="h-16 w-16 text-primary" />
                    </div>

                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center shrink-0">
                          <Users className="h-6 w-6 text-slate-400" />
                       </div>
                       <div>
                          <h4 className="font-bold text-sm text-slate-800 leading-tight group-hover:text-primary transition-colors">{row.name}</h4>
                          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">{degreeLabel[row.degree] ?? row.degree}</p>
                       </div>
                    </div>

                    <div className="space-y-3">
                       {tLoads.length === 0 ? (
                          <div className="py-8 text-center text-[10px] text-muted-foreground italic font-medium bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                             Боргузорӣ мавҷуд нест
                          </div>
                       ) : (
                          <div className="space-y-2">
                             {tLoads.map((l: any) => (
                                <div key={l.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100 group/item">
                                   <div className="flex flex-col min-w-0">
                                      <span className="text-xs font-bold text-slate-700 truncate">{l.subject?.name_tg ?? "—"}</span>
                                      <span className="text-[9px] font-black text-primary/70 uppercase tracking-tighter">{l.group?.name ?? "—"}</span>
                                   </div>
                                   <div className="flex flex-col items-end shrink-0 ml-2">
                                      <span className="font-black text-xs tabular-nums text-slate-800">{l.hours_per_week}</span>
                                      <span className="text-[8px] font-bold text-muted-foreground uppercase">с/ҳ</span>
                                   </div>
                                </div>
                             ))}
                             <div className="pt-3 mt-1 border-t border-slate-50 flex items-center justify-between px-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ҷамъбаст</span>
                                <div className="flex items-center gap-1.5">
                                   <span className="text-sm font-black text-primary">{row.hours}</span>
                                   <span className="text-[9px] font-bold text-slate-400">соат</span>
                                </div>
                             </div>
                          </div>
                       )}
                    </div>

                    <div className="flex items-center justify-end">
                       <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full bg-slate-50 hover:bg-primary hover:text-white transition-all opacity-0 group-hover:opacity-100 translate-x-4 group-hover:translate-x-0">
                          <ChevronRight className="h-4 w-4" />
                       </Button>
                    </div>
                 </div>
              );
           })}
        </div>

      </div>
    </div>
  );
}
