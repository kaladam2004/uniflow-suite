import { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  Users, GraduationCap, UserCheck, UserX, Search, Filter, 
  BookOpen, CreditCard, ChevronRight, Download, 
  TrendingUp, Award, AlertCircle, ArrowUpRight, ShieldAlert
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const FORM_LABEL: Record<string, string> = {
  full_time: "Рӯзона", part_time: "Ғоибона", evening: "Шабона",
};
const FUNDING_LABEL: Record<string, string> = {
  budget: "Буҷетӣ", contract: "Шартномавӣ", grant: "Грантӣ",
};
const LEVEL_LABEL: Record<string, string> = {
  bachelor: "Бакалавр", master: "Магистр", phd: "Аспирант", specialist: "Мутахассис",
};
const STATUS_LABEL: Record<string, { label: string; tone: "success" | "danger" | "warn" | "neutral" }> = {
  active: { label: "Фаъол", tone: "success" },
  expelled: { label: "Хориҷ", tone: "danger" },
  academic_leave: { label: "Рухсатии акад.", tone: "warn" },
  graduated: { label: "Хатмкарда", tone: "neutral" },
  transferred: { label: "Гузаронидашуда", tone: "neutral" },
};

export default function ViceDeanStudentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; 
  const { roles } = useAuth();
  
  // Faculty ID resolution for Vice-Dean context
  const facultyId = useMemo(() => {
    return roles.find(r => r.role === "vice_dean")?.faculty_id || 
           roles.find(r => r.role === "dean")?.faculty_id || 
           roles.find(r => r.role === "super_admin")?.faculty_id;
  }, [roles]);

  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["vd-students-premium", facultyId, filterCourse],
    enabled: !!facultyId,
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select(`
          id, user_id, course, study_form, funding_type, status, student_id_number,
          education_level, admission_year, specialty, gpa, total_credits_earned,
          profile:profiles!students_profile_fkey(first_name, last_name, middle_name, avatar_url),
          group:groups(name)
        `)
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course")
        .order("group_id");
      
      if (filterCourse !== "all") q = q.eq("course", Number(filterCourse));
      
      const { data, error } = await q.limit(1000);
      if (error) throw error;
      return data as any[];
    },
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return students;
    return students.filter((r: any) => {
      const name = `${r.profile?.last_name ?? ""} ${r.profile?.first_name ?? ""}`.toLowerCase();
      return (
        name.includes(s) ||
        (r.student_id_number ?? "").toLowerCase().includes(s) ||
        (r.group?.name ?? "").toLowerCase().includes(s)
      );
    });
  }, [students, search]);

  const stats = useMemo(() => {
    const validGpas = students.filter((s: any) => s.gpa != null).map((s: any) => Number(s.gpa));
    const avgGpa = validGpas.length > 0 ? validGpas.reduce((a, b) => a + b, 0) / validGpas.length : 0;

    return {
      total: students.length,
      active: students.filter((s: any) => s.status === "active").length,
      risk: students.filter((s: any) => s.gpa !== null && s.gpa < 2.5).length,
      excellent: students.filter((s: any) => s.gpa !== null && s.gpa >= 4.5).length,
      avgGpa: avgGpa.toFixed(2),
    };
  }, [students]);

  if (!facultyId && !isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <div className="premium-card p-12 text-center max-w-md">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-black text-slate-900 mb-2 tracking-tight">Дастрасӣ маҳдуд аст</h2>
          <p className="text-slate-500 text-sm font-medium">Маълумоти факултет дар профили шумо ёфт нашуд.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users className="h-3 w-3 mr-1" />
              Назорати академӣ
            </div>
            <h1 className="premium-h1">Донишҷӯёни факултет</h1>
            <p className="premium-subtitle">Назорати умумии контингент, нишондиҳандаҳои академӣ ва рейтинг.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи донишҷӯ ё гурӯҳ..."
                className="h-10 pl-10 w-[260px] bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Select value={filterCourse} onValueChange={setFilterCourse}>
              <SelectTrigger className="h-10 w-[140px] border-none bg-white/80 font-bold text-xs rounded-xl">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-indigo-500" />
                  <SelectValue placeholder="Курс" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
                {[1, 2, 3, 4, 5, 6].map((c) => (
                  <SelectItem key={c} value={c.toString()} className="font-bold">{c}-ум курс</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white/80">
               <Download className="h-4 w-4 text-slate-500" />
            </Button>
          </div>
        </div>

        {/* ── Strategic Stats Grid ───────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
           {[
             { label: "Донишҷӯён", value: stats.total, icon: Users, color: "blue", sub: `Фаъол: ${stats.active}` },
             { label: "GPA Миёна", value: stats.avgGpa, icon: TrendingUp, color: "indigo", sub: "Нишондиҳандаи кулл" },
             { label: "Гурӯҳи хатар", value: stats.risk, icon: AlertCircle, color: "rose", sub: "GPA < 2.5" },
             { label: "Рейтинги аъло", value: stats.excellent, icon: Award, color: "emerald", sub: "GPA > 4.5" },
           ].map((s) => (
             <div key={s.label} className="premium-card p-5 group hover:shadow-xl transition-all relative overflow-hidden">
                <div className={cn(
                  "absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity",
                  s.color === "blue" ? "text-blue-500" :
                  s.color === "indigo" ? "text-indigo-500" :
                  s.color === "rose" ? "text-rose-500" :
                  "text-emerald-500"
                )}>
                   <s.icon className="h-16 w-16" />
                </div>
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg mb-3 shrink-0",
                  s.color === "blue" ? "bg-blue-500 shadow-blue-500/20" :
                  s.color === "indigo" ? "bg-indigo-600 shadow-indigo-600/20" :
                  s.color === "rose" ? "bg-rose-500 shadow-rose-500/20" :
                  "bg-emerald-500 shadow-emerald-500/20"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
                <p className="text-2xl font-black mt-1 leading-none">{isLoading ? "—" : s.value}</p>
                <p className="text-[9px] font-bold text-muted-foreground mt-2 uppercase tracking-tight">{s.sub}</p>
             </div>
           ))}
        </div>

        {/* ── Students Table ─────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                 <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                    <GraduationCap className="h-4 w-4" />
                 </div>
                 <h3 className="font-black text-sm tracking-tight">Контингенти донишҷӯён ({filtered.length})</h3>
              </div>
              <div className="flex items-center gap-2">
                 <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                 <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Маълумоти синхронӣ</span>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Донишҷӯ</th>
                       <th>Маълумоти академикӣ</th>
                       <th className="text-center">Курс</th>
                       <th>Маълумот</th>
                       <th className="text-right">GPA</th>
                       <th>Ҳолат</th>
                       <th className="w-10"></th>
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 10 }).map((_, i) => (
                          <tr key={i}><td colSpan={7} className="px-6 py-6"><Skeleton className="h-12 w-full rounded-xl" /></td></tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={7} className="py-24 text-center">
                          <Users className="h-12 w-12 text-slate-100 mx-auto mb-4" />
                          <p className="text-muted-foreground italic text-sm">Донишҷӯён ёфт нашуданд</p>
                       </td></tr>
                    ) : (
                       filtered.map((r) => {
                          const s = STATUS_LABEL[r.status ?? ""] ?? { label: r.status ?? "—", tone: "neutral" as const };
                          return (
                             <tr key={r.id} className="group transition-colors hover:bg-slate-50/50 cursor-pointer" onClick={() => navigate(`/${base}/students/${r.id}`)}>
                                <td>
                                   <div className="flex items-center gap-4">
                                      <div className="h-12 w-12 rounded-[14px] bg-slate-100 overflow-hidden border border-slate-200 shrink-0 shadow-sm group-hover:shadow-md group-hover:border-indigo-600/20 transition-all">
                                         {r.profile?.avatar_url ? (
                                            <img src={r.profile.avatar_url} className="h-full w-full object-cover" />
                                         ) : (
                                            <div className="h-full w-full flex items-center justify-center text-[10px] font-black text-slate-400 uppercase">
                                               {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                                            </div>
                                         )}
                                      </div>
                                      <div className="min-w-0">
                                         <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                                            {r.profile?.last_name} {r.profile?.first_name}
                                         </div>
                                         <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                                            <CreditCard className="h-3 w-3" />
                                            {r.student_id_number || "ID: —"}
                                         </div>
                                      </div>
                                   </div>
                                </td>
                                <td>
                                   <div className="flex flex-col">
                                      <span className="text-xs font-bold text-slate-700">{r.group?.name ?? "—"}</span>
                                      <span className="text-[9px] text-muted-foreground font-medium uppercase truncate max-w-[140px] mt-0.5">{r.specialty || "Ихтисос таъин нашудааст"}</span>
                                   </div>
                                </td>
                                <td className="text-center">
                                   <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-slate-50 text-[11px] font-black text-slate-600 border border-slate-100 shadow-sm">
                                      {r.course}
                                   </span>
                                </td>
                                <td>
                                   <div className="flex flex-col gap-1">
                                      <div className="flex items-center gap-1.5">
                                         <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                                         <span className="text-[10px] font-bold text-slate-700 uppercase tracking-tight">{LEVEL_LABEL[r.education_level ?? ""] ?? r.education_level}</span>
                                      </div>
                                      <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-tighter ml-4">
                                         {FORM_LABEL[r.study_form ?? ""] ?? r.study_form} · {FUNDING_LABEL[r.funding_type ?? ""] ?? r.funding_type}
                                      </span>
                                   </div>
                                </td>
                                <td className="text-right">
                                   <div className="flex flex-col items-end gap-1">
                                      <div className={cn(
                                         "inline-flex items-center justify-center h-6 px-3 rounded-lg font-black text-[10px] border shadow-sm",
                                         r.gpa == null ? "text-muted-foreground bg-slate-50 border-slate-100" :
                                         r.gpa >= 4.5 ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                         r.gpa < 2.5 ? "bg-rose-50 text-rose-600 border-rose-100" :
                                         "bg-indigo-50 text-indigo-600 border-indigo-100",
                                      )}>
                                         GPA: {r.gpa != null ? Number(r.gpa).toFixed(2) : "0.00"}
                                      </div>
                                      <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-tight">Кредит: {r.total_credits_earned || 0}</span>
                                   </div>
                                </td>
                                <td>
                                   <SmartBadge variant={s.tone} className="text-[9px] py-1 font-black uppercase tracking-widest">{s.label}</SmartBadge>
                                </td>
                                <td className="text-right">
                                   <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center opacity-0 group-hover:opacity-100 group-hover:bg-indigo-600/5 transition-all">
                                      <ArrowUpRight className="h-4 w-4 text-indigo-600" />
                                   </div>
                                </td>
                             </tr>
                          )
                       })
                    )}
                 </tbody>
              </table>
           </div>
        </div>

      </div>
    </div>
  );
}
