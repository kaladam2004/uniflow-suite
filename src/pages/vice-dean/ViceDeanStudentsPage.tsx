import { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Users, 
  GraduationCap, 
  UserCheck, 
  UserX, 
  Search, 
  Filter, 
  BookOpen, 
  CreditCard, 
  ChevronRight, 
  Download,
  ShieldAlert
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const FORM_LABEL: Record<string, string> = {
  full_time: "Рӯзона", part_time: "Ғоибона", evening: "Шабона",
};
const FUNDING_LABEL: Record<string, string> = {
  budget: "Буҷетӣ", contract: "Шартномавӣ", grant: "Грантӣ",
};
const LEVEL_LABEL: Record<string, string> = {
  bachelor: "Бакалавр", master: "Магистр", phd: "Аспирант", specialist: "Мутахассис",
};
const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  active: { label: "Фаъол", color: "text-emerald-600", bg: "bg-emerald-50" },
  expelled: { label: "Хориҷ", color: "text-rose-600", bg: "bg-rose-50" },
  academic_leave: { label: "Рухсатии акад.", color: "text-amber-600", bg: "bg-amber-50" },
  graduated: { label: "Хатмкарда", color: "text-slate-600", bg: "bg-slate-50" },
  transferred: { label: "Гузаронидашуда", color: "text-slate-600", bg: "bg-slate-50" },
};

export default function ViceDeanStudentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; 
  const { roles } = useAuth();
  
  // Faculty ID resolution
  const facultyId = useMemo(() => {
    return roles.find(r => r.role === "vice_dean")?.faculty_id || 
           roles.find(r => r.role === "dean")?.faculty_id || 
           roles.find(r => r.role === "super_admin")?.faculty_id;
  }, [roles]);

  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["vd-students-list", facultyId, filterCourse],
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

  if (!facultyId && !isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-md shadow-sm">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Дастрасӣ маҳдуд аст</h2>
          <p className="text-slate-500 text-sm">Маълумоти факултет дар профили шумо ёфт нашуд.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white space-y-8 pb-20 p-6 animate-in fade-in duration-500">
      {/* --- Header (Clean Light Mode) --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-100 pb-8">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Донишҷӯёни факултет</h1>
          <p className="text-slate-500 text-sm font-medium">Рӯйхати умумӣ ва назорати нишондиҳандаҳои академӣ.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input 
              placeholder="Ҷустуҷӯ..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-11 bg-slate-50 border-slate-200 rounded-xl w-[260px] focus-visible:ring-indigo-500" 
            />
          </div>
          
          <Select value={filterCourse} onValueChange={setFilterCourse}>
            <SelectTrigger className="h-11 w-[140px] border-slate-200 bg-white rounded-xl font-bold text-xs">
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-indigo-500" />
                <SelectValue placeholder="Курс" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-200 shadow-2xl">
              <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <SelectItem key={c} value={c.toString()} className="font-bold">{c}-ум курс</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl border-slate-200 bg-white hover:bg-slate-50">
             <Download className="h-4 w-4 text-slate-500" />
          </Button>
        </div>
      </div>

      {/* --- Stats Grid --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "Ҳамагӣ", value: stats.total, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Фаъол", value: stats.active, icon: UserCheck, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Хатар (GPA < 2.5)", value: stats.risk, icon: UserX, color: "text-rose-600", bg: "bg-rose-50" },
          { label: "Аъло (GPA > 4.5)", value: stats.excellent, icon: GraduationCap, color: "text-indigo-600", bg: "bg-indigo-50" }
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center justify-between hover:border-slate-300 transition-colors">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{stat.value}</h3>
            </div>
            <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", stat.bg)}>
              <stat.icon className={cn("h-6 w-6", stat.color)} />
            </div>
          </div>
        ))}
      </div>

      {/* --- Students Table --- */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
           <h3 className="font-bold text-slate-900 text-sm">Рӯйхати донишҷӯён ({filtered.length})</h3>
           <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Маълумоти фаъол</span>
           </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Донишҷӯ</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Гурӯҳ</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Курс</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Маълумот</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">GPA</th>
                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ҳолат</th>
                <th className="px-6 py-4 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}><td colSpan={7} className="px-6 py-6"><div className="h-8 bg-slate-50 animate-pulse rounded-lg" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-20 text-center text-slate-400 italic font-medium">Донишҷӯён ёфт нашуданд</td></tr>
              ) : filtered.map((r) => {
                const s = STATUS_LABEL[r.status ?? ""] ?? { label: r.status ?? "—", color: "text-slate-600", bg: "bg-slate-50" };
                return (
                  <tr 
                    key={r.id} 
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer group" 
                    onClick={() => navigate(`/${base}/students/${r.id}`)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0 shadow-sm group-hover:shadow-md transition-all">
                          {r.profile?.avatar_url ? (
                            <img src={r.profile.avatar_url} className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-slate-400 uppercase">
                              {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {r.profile?.last_name} {r.profile?.first_name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-bold flex items-center gap-1.5 mt-0.5">
                            <CreditCard className="h-3 w-3" />
                            {r.student_id_number || "ID NADORAD"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                        <span className="text-xs font-bold text-slate-700">{r.group?.name ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600 border border-slate-200/50">
                        {r.course}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-bold text-slate-700 uppercase">{LEVEL_LABEL[r.education_level ?? ""] ?? r.education_level}</span>
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">
                          {FORM_LABEL[r.study_form ?? ""] ?? r.study_form} · {FUNDING_LABEL[r.funding_type ?? ""] ?? r.funding_type}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={cn(
                        "inline-flex items-center justify-center h-7 px-3 rounded-xl font-bold text-[10px] border",
                        r.gpa == null ? "text-slate-400 bg-slate-50 border-slate-100" :
                        r.gpa >= 4.5 ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                        r.gpa < 2.5 ? "bg-rose-50 text-rose-600 border-rose-100" :
                        "bg-indigo-50 text-indigo-600 border-indigo-100",
                      )}>
                        {r.gpa != null ? Number(r.gpa).toFixed(2) : "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <Badge className={cn(
                        "rounded-lg font-bold text-[8px] border-none px-2.5 py-1 uppercase tracking-wider",
                        s.bg, s.color
                      )}>
                        {s.label}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 transition-all group-hover:translate-x-1" />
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
