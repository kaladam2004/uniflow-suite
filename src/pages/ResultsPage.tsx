import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Award, Download, FileText, Search, Filter,
  ChevronRight, ArrowRight, User, BookOpen,
  TrendingUp, Star, Target, Info, Printer
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { letterGradeColor, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface StudentResult {
  student: any;
  results: Record<string, any>;
  final_avg: number;
}

export default function ResultsPage() {
  const { t } = useTranslation();
  const labels = useEnumLabels();
  const { hasAnyRole } = useAuth();
  const isStaff = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "curator", "teacher", "registrar", "exam_manager"]);

  const [groupId, setGroupId] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("current");
  const [search, setSearch] = useState("");

  // Fetch Semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-results"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const selectedSemesterId = useMemo(() => {
    if (semesterFilter === "current") return semesters.find(s => s.is_current)?.id || semesters[0]?.id;
    return semesterFilter;
  }, [semesterFilter, semesters]);

  // Fetch Groups
  const { data: groups = [] } = useQuery({
    queryKey: ["groups-results"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, code").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  // Fetch Results Data
  const { data: resultsData, isLoading } = useQuery({
    queryKey: ["results-matrix", groupId, selectedSemesterId],
    enabled: !!groupId && !!selectedSemesterId,
    queryFn: async () => {
      // 1. Fetch Students in group
      const { data: students } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles(user_id, first_name, last_name, avatar_url)")
        .eq("group_id", groupId)
        .is("deleted_at", null);

      if (!students?.length) return { students: [], subjects: [], matrix: [] };

      const studentIds = students.map(s => s.id);

      // 2. Fetch Final Results for these students in this semester
      const { data: finalResults } = await supabase
        .from("final_results")
        .select("*")
        .in("student_id", studentIds)
        .eq("semester_id", selectedSemesterId!);

      // 3. Fetch Subjects involved
      const usedSubjectIds = Array.from(new Set((finalResults ?? []).map(r => r.subject_id)));
      const { data: subjects } = usedSubjectIds.length 
        ? await supabase.from("subjects").select("id, code, name_tg").in("id", usedSubjectIds)
        : { data: [] };

      // 4. Build Matrix
      const matrix = students.map(s => {
        const studentResults: Record<string, any> = {};
        let total = 0;
        let count = 0;
        
        (finalResults ?? []).filter(r => r.student_id === s.id).forEach(r => {
          studentResults[r.subject_id] = r;
          if (r.final_score) {
             total += Number(r.final_score);
             count++;
          }
        });

        return {
          student: s,
          results: studentResults,
          final_avg: count > 0 ? total / count : 0
        };
      });

      // Sort by last name
      matrix.sort((a, b) => {
         const nameA = `${(a.student.profile as any)?.last_name || ""} ${(a.student.profile as any)?.first_name || ""}`;
         const nameB = `${(b.student.profile as any)?.last_name || ""} ${(b.student.profile as any)?.first_name || ""}`;
         return nameA.localeCompare(nameB);
      });

      return {
        students,
        subjects: subjects ?? [],
        matrix
      };
    }
  });

  const filteredMatrix = useMemo(() => {
    if (!resultsData?.matrix) return [];
    const q = search.trim().toLowerCase();
    if (!q) return resultsData.matrix;
    return resultsData.matrix.filter((m: any) => {
       const p = m.student.profile as any;
       return `${p?.first_name} ${p?.last_name} ${m.student.student_id_number}`.toLowerCase().includes(q);
    });
  }, [resultsData, search]);

  const handleExportCSV = () => {
    if (!resultsData?.matrix?.length) return;
    const { subjects, matrix } = resultsData;
    const header = ["№", "Донишҷӯ", "ID", ...subjects.map(s => `${s.code} (Итог/Баҳо)`)];
    const rows = matrix.map((m: any, i: number) => {
       const p = m.student.profile as any;
       const cols = subjects.map(s => {
          const r = m.results[s.id];
          return r ? `"${r.final_score?.toFixed(1) ?? ""} / ${r.letter_grade ?? ""}"` : '"—"';
       });
       return [i + 1, `"${p?.last_name} ${p?.first_name}"`, m.student.student_id_number, ...cols].join(",");
    });
    
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Натиҷаҳо_${groups.find(g => g.id === groupId)?.name || ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t('results.csvSuccess'));
  };

  const gradeColor = (grade: string | null) => {
     if (!grade) return "text-slate-300";
     const g = grade.toUpperCase();
     if (g.startsWith("A")) return "text-blue-600";
     if (g.startsWith("B")) return "text-emerald-600";
     if (g.startsWith("C")) return "text-amber-600";
     if (g.startsWith("D")) return "text-orange-600";
     return "text-rose-600";
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Award className="h-3 w-3 mr-1 text-primary" />
              {t('results.eyebrow')}
            </div>
            <h1 className="premium-h1">{t('results.pageTitle')}</h1>
            <p className="premium-subtitle">{t('results.subtitle')}</p>
          </div>

          <div className="flex items-center gap-2">
             <Button 
                variant="outline" 
                onClick={handleExportCSV} 
                disabled={!groupId || isLoading}
                className="h-11 px-6 rounded-xl border-emerald-200 text-emerald-600 hover:bg-emerald-50 font-black text-[10px] uppercase tracking-widest gap-2"
             >
                <Download className="h-4 w-4" />
                CSV
             </Button>
             <Button
                onClick={() => window.print()}
                disabled={!groupId || isLoading}
                className="h-11 px-6 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2"
             >
                <Printer className="h-4 w-4" />
                {t('common.print')}
             </Button>
          </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                 placeholder={t('results.searchPlaceholder')}
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="h-8 w-px bg-slate-200 hidden lg:block" />

           <div className="flex items-center gap-3 w-full lg:w-auto">
              <Select value={semesterFilter} onValueChange={setSemesterFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder={t('results.semesterLabel')} />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="current" className="font-bold">{t('results.currentSemester')}</SelectItem>
                    {semesters.map((s) => (
                       <SelectItem key={s.id} value={s.id}>{s.type === 'autumn' ? t('semesterType.autumn') : t('semesterType.spring')}</SelectItem>
                    ))}
                 </SelectContent>
              </Select>

              <Select value={groupId} onValueChange={setGroupId}>
                 <SelectTrigger className="h-12 w-full lg:w-56 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder={t('results.selectGroup')} />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl max-h-[300px]">
                    {groups.map((g) => (
                       <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                 </SelectContent>
              </Select>

              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
                 <Filter className="h-4 w-4" />
              </Button>
           </div>
        </div>

        {/* ── Table Matrix ──────────────────────────────────── */}
        {!groupId ? (
           <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
              <BookOpen className="h-16 w-16 mx-auto text-slate-200" />
              <div>
                 <p className="text-lg font-bold text-slate-700">{t('results.noGroupSelected')}</p>
                 <p className="text-sm text-slate-400">{t('results.noGroupDesc')}</p>
              </div>
           </div>
        ) : isLoading ? (
           <div className="space-y-4">
              <Skeleton className="h-12 w-full rounded-2xl" />
              <div className="grid grid-cols-1 gap-3">
                 {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
              </div>
           </div>
        ) : (
           <div className="premium-card overflow-hidden">
              <div className="p-5 border-b bg-white/50 flex items-center justify-between">
                 <h3 className="font-bold text-sm">{t('results.gradeMatrix')} ({filteredMatrix.length})</h3>
                 <div className="flex items-center gap-2">
                    <SmartBadge variant="info" className="text-[9px]">{t('results.summary')}</SmartBadge>
                 </div>
              </div>

              <div className="overflow-x-auto">
                 <table className="smart-table w-full">
                    <thead>
                       <tr>
                          <th className="w-12 text-center sticky left-0 z-20 bg-slate-50">№</th>
                          <th className="sticky left-12 z-20 bg-slate-50 min-w-[220px]">{t('results.studentCol')}</th>
                          {resultsData?.subjects.map((sub: any) => (
                             <th key={sub.id} className="text-center min-w-[120px] bg-slate-50/50">
                                <div className="flex flex-col items-center">
                                   <span className="font-black text-[11px] text-slate-800">{sub.code}</span>
                                   <span className="text-[9px] font-medium text-slate-400 truncate max-w-[100px]">{sub.name_tg}</span>
                                </div>
                             </th>
                          ))}
                          <th className="text-center min-w-[100px] bg-primary/5">
                             <span className="text-[10px] font-black uppercase tracking-widest text-primary">{t('results.gpaAverage')}</span>
                          </th>
                       </tr>
                    </thead>
                    <tbody>
                       {filteredMatrix.length === 0 ? (
                          <tr><td colSpan={resultsData!.subjects.length + 3} className="py-20 text-center text-muted-foreground italic">{t('results.noDataFound')}</td></tr>
                       ) : (
                          filteredMatrix.map((m: any, i: number) => {
                             const p = m.student.profile as any;
                             return (
                                <tr key={m.student.id} className="group hover:bg-slate-50 transition-colors">
                                   <td className="text-center font-mono text-[10px] text-slate-400 sticky left-0 z-10 bg-white group-hover:bg-slate-50">{i + 1}</td>
                                   <td className="sticky left-12 z-10 bg-white group-hover:bg-slate-50">
                                      <div className="flex items-center gap-3">
                                         <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200">
                                            {p?.avatar_url ? (
                                               <img src={p.avatar_url} alt="" className="w-full h-full object-cover" />
                                            ) : (
                                               <User className="h-4 w-4 text-slate-400" />
                                            )}
                                         </div>
                                         <div className="flex flex-col min-w-0">
                                            <span className="font-bold text-xs text-slate-800 truncate">
                                               {p?.last_name} {p?.first_name}
                                            </span>
                                            <span className="text-[9px] text-slate-400 font-mono">
                                               {m.student.student_id_number}
                                            </span>
                                         </div>
                                      </div>
                                   </td>
                                   {resultsData?.subjects.map((sub: any) => {
                                      const res = m.results[sub.id];
                                      return (
                                         <td key={sub.id} className="text-center border-x border-slate-50/50">
                                            {res ? (
                                               <div className="flex flex-col items-center">
                                                  <span className={cn("font-black text-sm tabular-nums", gradeColor(res.letter_grade))}>
                                                     {res.final_score?.toFixed(1)}
                                                  </span>
                                                  <span className={cn("text-[10px] font-black tracking-tighter uppercase", gradeColor(res.letter_grade))}>
                                                     {res.letter_grade}
                                                  </span>
                                               </div>
                                            ) : (
                                               <span className="text-slate-100 text-lg font-black">—</span>
                                            )}
                                         </td>
                                      );
                                   })}
                                   <td className="text-center bg-primary/5 border-l border-primary/10">
                                      <div className="flex flex-col items-center">
                                         <span className="font-black text-sm text-primary tabular-nums">
                                            {m.final_avg?.toFixed(2)}
                                         </span>
                                         <div className="flex gap-0.5">
                                            {Array.from({ length: Math.round(m.final_avg / 20) }).map((_, i) => (
                                               <Star key={i} className="h-2 w-2 text-primary fill-primary" />
                                            ))}
                                         </div>
                                      </div>
                                   </td>
                                </tr>
                             );
                          })
                       )}
                    </tbody>
                 </table>
              </div>
           </div>
        )}

        {/* ── Footer Info ───────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-10">
           <div className="premium-card p-6 flex gap-4 bg-white/50">
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                 <Info className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('results.gradingSystem')}</p>
                 <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {[
                       { g: "A", r: "90-100", c: "blue" },
                       { g: "B", r: "76-89", c: "emerald" },
                       { g: "C", r: "70-75", c: "amber" },
                       { g: "D", r: "50-69", c: "orange" },
                       { g: "F", r: "0-49", c: "rose" }
                    ].map(item => (
                       <div key={item.g} className="flex items-center gap-1.5">
                          <div className={cn("w-2 h-2 rounded-full", `bg-${item.c}-500`)} />
                          <span className="text-[10px] font-bold text-slate-600">{item.g}: {item.r}</span>
                       </div>
                    ))}
                 </div>
              </div>
           </div>

           <div className="premium-card p-6 flex gap-4 bg-primary/5 border-primary/10">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
                 <TrendingUp className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black uppercase tracking-widest text-primary">{t('results.gpaCalc')}</p>
                 <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                    {t('results.gpaDesc')}
                 </p>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
