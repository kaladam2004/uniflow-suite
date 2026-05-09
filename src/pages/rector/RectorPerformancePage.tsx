import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  TrendingUp, AlertTriangle, Award, GraduationCap, Search, Activity, 
  BarChart3, ArrowUpRight, ChevronRight, Target, Zap, Download, Filter, Star,
  Users, UserCheck, UserX, Mail, Building2, Calendar
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import { motion } from "framer-motion";

interface FacultyPerf {
  id: string;
  name: string;
  total: number;
  avgGpa: number | null;
  passRate: number | null;
  atRisk: number;
}

export default function RectorPerformancePage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [facultyFilter, setFacultyFilter] = useState<string>("all");

  const { data: faculties = [], isLoading: loadingFacs } = useQuery({
    queryKey: ["rector-perf-faculties-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      if (error) throw error;
      return (data ?? []) as { id: string; name_tg: string }[];
    },
  });

  const { data: allStudents = [] } = useQuery({
    queryKey: ["rector-perf-students-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("id, faculty_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name, email, status)").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: allGrades = [] } = useQuery({
    queryKey: ["rector-perf-grades-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("final_results").select("student_id, final_score, is_passed").limit(10000);
      if (error) throw error;
      return (data ?? []) as { student_id: string; final_score: number | null; is_passed: boolean }[];
    },
  });

  const { data: allRisks = [] } = useQuery({
    queryKey: ["rector-perf-risks-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("risk_alerts").select("student_id, students!inner(faculty_id)").eq("is_resolved", false);
      if (error) return [];
      return data as any[];
    },
  });

  const rows: FacultyPerf[] = useMemo(() => {
    const riskMap = new Map<string, number>();
    for (const r of allRisks) {
      const facId = (r.students as any)?.faculty_id;
      if (facId) riskMap.set(facId, (riskMap.get(facId) || 0) + 1);
    }
    const gradeMap = new Map<string, { final_score: number | null; is_passed: boolean }[]>();
    for (const g of allGrades) {
      const arr = gradeMap.get(g.student_id) ?? [];
      arr.push(g);
      gradeMap.set(g.student_id, arr);
    }
    return faculties.map((f) => {
      const studentIds = allStudents.filter((s) => s.faculty_id === f.id).map((s) => s.id);
      const grades = studentIds.flatMap((sid) => gradeMap.get(sid) ?? []);
      const valid = grades.filter((g) => g.final_score != null);
      const avgGpa = valid.length > 0 ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2) : null;
      const passRate = grades.length > 0 ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100) : null;
      return { id: f.id, name: f.name_tg, total: studentIds.length, avgGpa, passRate, atRisk: riskMap.get(f.id) || 0 };
    });
  }, [faculties, allStudents, allGrades, allRisks]);

  const filteredFaculties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q));
  }, [rows, search]);

  const studentPerformanceRows = useMemo(() => {
    const gradeMap = new Map<string, { final_score: number | null; is_passed: boolean }[]>();
    for (const g of allGrades) {
      const arr = gradeMap.get(g.student_id) ?? [];
      arr.push(g);
      gradeMap.set(g.student_id, arr);
    }

    return allStudents.map(s => {
      const grades = gradeMap.get(s.id) ?? [];
      const valid = grades.filter(g => g.final_score != null);
      const avgGpa = valid.length > 0 ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2) : 0;
      const risks = allRisks.filter(r => r.student_id === s.id).length;
      return { ...s, avgGpa, risks };
    }).filter(s => {
       const q = studentSearch.toLowerCase();
       const name = `${s.profile?.last_name} ${s.profile?.first_name}`.toLowerCase();
       const matchesSearch = name.includes(q) || (s.student_id_number || "").toLowerCase().includes(q);
       const matchesFaculty = facultyFilter === "all" || s.faculty_id === facultyFilter;
       return matchesSearch && matchesFaculty;
    }).sort((a, b) => (b.avgGpa || 0) - (a.avgGpa || 0)).slice(0, 50);
  }, [allStudents, allGrades, allRisks, studentSearch, facultyFilter]);

  const stats = useMemo(() => {
    const v = rows.filter((r) => r.avgGpa != null);
    const overallGpa = v.length > 0 ? +(v.reduce((a, r) => a + (r.avgGpa ?? 0), 0) / v.length).toFixed(2) : 0;
    const vp = rows.filter((r) => r.passRate != null);
    const overallPass = vp.length > 0 ? Math.round(vp.reduce((a, r) => a + (r.passRate ?? 0), 0) / vp.length) : 0;
    return { overallGpa, overallPass, totalAtRisk: rows.reduce((a, r) => a + r.atRisk, 0), totalStudents: rows.reduce((a, r) => a + r.total, 0) };
  }, [rows]);

  const mainStats = [
    { label: "GPA-И УМУМӢ", value: stats.overallGpa || "0.0", icon: Award, color: "indigo", sub: "Global Average" },
    { label: "МУВАФФАҚИЯТ", value: `${stats.overallPass}%`, icon: TrendingUp, color: "emerald", sub: "Pass Rate" },
    { label: "ХАТАРҲОИ ФАЪОЛ", value: stats.totalAtRisk, icon: AlertTriangle, color: "rose", sub: "Attention Required" },
    { label: "ДОНИШҶӮЁН", value: stats.totalStudents, icon: GraduationCap, color: "blue", sub: "Active Population" },
  ];

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1500px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Academic Performance Index</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Натиҷаҳо</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Real-time Analytics</span>
                 <span className="truncate max-w-[400px]">Аналитикаи академии тамоми донишгоҳ</span>
              </div>
           </div>
           <div className="flex items-center gap-3">
              {/* Read only view */}
           </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {mainStats.map((s, i) => (
             <PremiumCard key={s.label} className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "indigo" ? "bg-indigo-50 text-indigo-600 shadow-indigo-100" :
                      s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                      "bg-rose-50 text-rose-600 shadow-rose-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {loadingFacs ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
           ))}
        </div>

        {/* ── Faculty Overview ────────────────────────────────────── */}
        <div className="space-y-6">
           <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center"><Building2 className="h-5 w-5" /></div>
                 <h2 className="text-2xl font-black tracking-tight">Нишондиҳандаҳои Факултетҳо</h2>
              </div>
              <div className="relative group">
                 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                 <Input
                   placeholder="Ҷустуҷӯи факултет..."
                   className="h-11 pl-10 w-[240px] rounded-xl bg-white border-slate-100 font-bold text-xs"
                   value={search}
                   onChange={(e) => setSearch(e.target.value)}
                 />
              </div>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredFaculties.map((f, i) => (
                <PremiumCard key={f.id} className="p-0 overflow-hidden border-none shadow-xl hover:shadow-2xl transition-all group">
                   <div className="p-6 border-b bg-white flex items-center justify-between">
                      <h4 className="font-black text-slate-800 text-sm line-clamp-1">{f.name}</h4>
                      <BarChart3 className="h-4 w-4 text-slate-200 group-hover:text-primary transition-colors" />
                   </div>
                   <div className="p-6 space-y-4 bg-slate-50/50 text-center">
                      <div className="space-y-1">
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Avg GPA</p>
                         <p className="text-2xl font-black text-indigo-600">{f.avgGpa ?? "—"}</p>
                      </div>
                      <div className="h-1.5 bg-white rounded-full overflow-hidden border border-slate-100">
                         <div className={cn("h-full", (f.passRate || 0) > 75 ? "bg-emerald-500" : "bg-rose-500")} style={{ width: `${f.passRate || 0}%` }} />
                      </div>
                   </div>
                </PremiumCard>
              ))}
           </div>
        </div>

        {/* ── Student Performance Table ───────────────────────────── */}
        <div className="space-y-6">
           <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20"><Users className="h-5 w-5" /></div>
                 <h2 className="text-2xl font-black tracking-tight">Мониторинги Донишҷӯён</h2>
              </div>
              <div className="flex items-center gap-3 w-full lg:w-auto">
                 <div className="relative flex-1 lg:w-80 group">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors" />
                    <Input
                      placeholder="Ҷустуҷӯ бо ном ё ID..."
                      className="h-12 pl-10 rounded-xl bg-white border-slate-100 font-bold text-xs"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                 </div>
                 <Select value={facultyFilter} onValueChange={setFacultyFilter}>
                    <SelectTrigger className="h-12 w-48 rounded-xl bg-white border-slate-100 font-black text-[10px] uppercase tracking-widest">
                       <SelectValue placeholder="ФИЛТРИ ФАКУЛТЕТ" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                       <SelectItem value="all">Ҳама факултетҳо</SelectItem>
                       {faculties.map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                    </SelectContent>
                 </Select>
              </div>
           </div>

           <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl rounded-[2.5rem] bg-white/80 backdrop-blur-xl">
              <div className="overflow-x-auto">
                 <table className="w-full">
                    <thead>
                       <tr className="bg-slate-50/50 border-b border-slate-100">
                          <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Донишҷӯ</th>
                          <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">GPA</th>
                          <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Ҳолат</th>
                          <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Хатарҳо</th>
                          <th className="px-8 py-6 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Амал</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {loadingFacs ? (
                          Array.from({ length: 8 }).map((_, i) => <tr key={i}><td colSpan={5} className="px-8 py-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>)
                       ) : studentPerformanceRows.map(s => (
                          <tr 
                            key={s.id} 
                            onClick={() => navigate(`/rector/students/${s.id}`)}
                            className="group hover:bg-slate-50 transition-all cursor-pointer"
                          >
                             <td className="px-8 py-5">
                                <div className="flex items-center gap-4">
                                   <Avatar className="h-12 w-12 rounded-2xl border-2 border-white shadow-sm ring-1 ring-slate-100 group-hover:scale-110 transition-transform">
                                      <AvatarFallback className="bg-primary/5 text-primary font-black text-xs">
                                         {initials(s.profile?.last_name, s.profile?.first_name)}
                                      </AvatarFallback>
                                   </Avatar>
                                   <div>
                                      <p className="font-black text-slate-900 group-hover:text-primary transition-colors">{s.profile?.last_name} {s.profile?.first_name}</p>
                                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.student_id_number}</p>
                                   </div>
                                </div>
                             </td>
                             <td className="px-8 py-5">
                                <span className={cn("text-sm font-black", s.avgGpa >= 3.5 ? "text-emerald-600" : s.avgGpa < 2 ? "text-rose-600" : "text-indigo-600")}>
                                   {s.avgGpa.toFixed(2)}
                                </span>
                             </td>
                             <td className="px-8 py-5">
                                <Badge className={cn("font-black text-[9px] tracking-widest uppercase border-none px-3 py-1", s.profile?.status === "active" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600")}>
                                   {s.profile?.status === "active" ? "ФАЪОЛ" : "МАҲКАМ"}
                                </Badge>
                             </td>
                             <td className="px-8 py-5">
                                {s.risks > 0 ? (
                                   <Badge className="bg-rose-50 text-rose-600 border-none font-black text-[9px] tracking-widest uppercase px-3 py-1 flex items-center gap-1.5 w-fit">
                                      <AlertTriangle className="h-3 w-3" /> {s.risks} ХАТАР
                                   </Badge>
                                ) : (
                                   <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">No Alerts</span>
                                )}
                             </td>
                             <td className="px-8 py-5 text-right">
                                <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-all duration-300">
                                   <ChevronRight className="h-5 w-5 text-slate-300" />
                                </div>
                             </td>
                          </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
           </PremiumCard>
        </div>

      </div>
    </div>
  );
}
