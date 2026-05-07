import { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Users, GraduationCap, UserCheck, UserX, Search, Filter, BookOpen, CreditCard, ChevronRight, MoreHorizontal, Download } from "lucide-react";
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

export default function DeanStudentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; // 'dean' or 'vice-dean'
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["dean-students", facultyId, filterCourse],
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

  const stats = useMemo(() => ({
    total: students.length,
    active: students.filter((s: any) => s.status === "active").length,
    risk: students.filter((s: any) => s.gpa !== null && s.gpa < 2.5).length,
    excellent: students.filter((s: any) => s.gpa !== null && s.gpa >= 4.5).length,
  }), [students]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users className="h-3 w-3 mr-1" />
              Контингенти донишҷӯён
            </div>
            <h1 className="premium-h1">Донишҷӯёни факултет</h1>
            <p className="premium-subtitle">Назорати рейтинг, давомот ва вазъи ҳуқуқии донишҷӯён.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи донишҷӯ ё гурӯҳ..."
                className="h-10 pl-10 w-[260px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Select value={filterCourse} onValueChange={setFilterCourse}>
              <SelectTrigger className="h-10 w-[140px] border-none bg-white/60 font-semibold text-xs">
                <div className="flex items-center gap-2">
                  <Filter className="h-3 w-3 text-primary" />
                  <SelectValue placeholder="Курс" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама курсҳо</SelectItem>
                {[1, 2, 3, 4, 5, 6].map((c) => (
                  <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white/60">
               <Download className="h-4 w-4 text-slate-500" />
            </Button>
          </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
           <div className="premium-card p-5 bg-blue-50/30 border-blue-100/50">
              <div className="flex items-center justify-between mb-3">
                 <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                    <Users className="h-5 w-5" />
                 </div>
                 <div className="text-[10px] font-black text-blue-500 bg-blue-500/5 px-2 py-0.5 rounded-full">+2.4%</div>
              </div>
              <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Ҳамагӣ</p>
              <p className="text-3xl font-black text-blue-800 mt-1">{stats.total}</p>
           </div>
           
           <div className="premium-card p-5 bg-emerald-50/30 border-emerald-100/50">
              <div className="flex items-center justify-between mb-3">
                 <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                    <UserCheck className="h-5 w-5" />
                 </div>
                 <div className="text-[10px] font-black text-emerald-500 bg-emerald-500/5 px-2 py-0.5 rounded-full">98%</div>
              </div>
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Фаъол</p>
              <p className="text-3xl font-black text-emerald-800 mt-1">{stats.active}</p>
           </div>

           <div className="premium-card p-5 bg-rose-50/30 border-rose-100/50">
              <div className="flex items-center justify-between mb-3">
                 <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                    <UserX className="h-5 w-5" />
                 </div>
                 <div className="text-[10px] font-black text-rose-500 bg-rose-500/5 px-2 py-0.5 rounded-full">Хатар</div>
              </div>
              <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest">GPA &lt; 2.5</p>
              <p className="text-3xl font-black text-rose-800 mt-1">{stats.risk}</p>
           </div>

           <div className="premium-card p-5 bg-violet-50/30 border-violet-100/50">
              <div className="flex items-center justify-between mb-3">
                 <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-600 flex items-center justify-center">
                    <GraduationCap className="h-5 w-5" />
                 </div>
                 <div className="text-[10px] font-black text-violet-500 bg-violet-500/5 px-2 py-0.5 rounded-full">Аъло</div>
              </div>
              <p className="text-[10px] font-black text-violet-600 uppercase tracking-widest">GPA &gt; 4.5</p>
              <p className="text-3xl font-black text-violet-800 mt-1">{stats.excellent}</p>
           </div>
        </div>

        {/* ── Table ──────────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm">Рӯйхати донишҷӯён ({filtered.length})</h3>
              <div className="flex items-center gap-2">
                 <div className="h-2 w-2 rounded-full bg-emerald-500" />
                 <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Маълумоти навшуда</span>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Донишҷӯ</th>
                       <th>Гурӯҳ</th>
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
                          <tr key={i}>
                             <td colSpan={7}><Skeleton className="h-14 w-full" /></td>
                          </tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={7} className="py-20 text-center text-muted-foreground italic">Донишҷӯён ёфт нашуданд</td></tr>
                    ) : (
                       filtered.map((r) => {
                          const s = STATUS_LABEL[r.status ?? ""] ?? { label: r.status ?? "—", tone: "neutral" as const };
                          return (
                             <tr key={r.id} className="group transition-colors hover:bg-slate-50/50 cursor-pointer" onClick={() => navigate(`/${base}/students/${r.id}`)}>
                                <td>
                                   <div className="flex items-center gap-3">
                                      <div className="h-10 w-10 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0 shadow-sm group-hover:shadow-md transition-shadow">
                                         {r.profile?.avatar_url ? (
                                            <img src={r.profile.avatar_url} className="h-full w-full object-cover" />
                                         ) : (
                                            <div className="h-full w-full flex items-center justify-center text-[11px] font-black text-slate-400">
                                               {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                                            </div>
                                         )}
                                      </div>
                                      <div>
                                         <div className="font-bold text-sm group-hover:text-primary transition-colors">
                                            {r.profile?.last_name} {r.profile?.first_name}
                                         </div>
                                         <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                                            <CreditCard className="h-2.5 w-2.5" />
                                            {r.student_id_number}
                                         </div>
                                      </div>
                                   </div>
                                </td>
                                <td>
                                   <div className="flex items-center gap-2">
                                      <BookOpen className="h-3 w-3 text-slate-400" />
                                      <span className="text-xs font-semibold">{r.group?.name ?? "—"}</span>
                                   </div>
                                </td>
                                <td className="text-center">
                                   <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-50 text-[11px] font-black text-slate-600">
                                      {r.course}
                                   </span>
                                </td>
                                <td>
                                   <div className="flex flex-col gap-1">
                                      <span className="text-[10px] font-bold text-slate-700">{LEVEL_LABEL[r.education_level ?? ""] ?? r.education_level}</span>
                                      <span className="text-[9px] text-muted-foreground font-medium uppercase tracking-tighter">
                                         {FORM_LABEL[r.study_form ?? ""] ?? r.study_form} · {FUNDING_LABEL[r.funding_type ?? ""] ?? r.funding_type}
                                      </span>
                                   </div>
                                </td>
                                <td className="text-right">
                                   <div className={cn(
                                      "inline-flex items-center justify-center h-7 px-3 rounded-xl font-black text-[10px]",
                                      r.gpa == null ? "text-muted-foreground bg-slate-50" :
                                      r.gpa >= 4.5 ? "bg-emerald-50 text-emerald-600" :
                                      r.gpa < 2.5 ? "bg-rose-50 text-rose-600" :
                                      "bg-blue-50 text-blue-600",
                                   )}>
                                      {r.gpa != null ? Number(r.gpa).toFixed(2) : "—"}
                                   </div>
                                </td>
                                <td>
                                   <SmartBadge variant={s.tone} className="text-[9px] py-1">{s.label}</SmartBadge>
                                </td>
                                <td className="text-right">
                                   <ChevronRight className="h-4 w-4 text-slate-300 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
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
