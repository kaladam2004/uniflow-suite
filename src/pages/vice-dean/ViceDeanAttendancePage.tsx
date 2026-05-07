import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import {
  ClipboardCheck, TrendingDown, Users2, BarChart3,
  AlertCircle, ChevronRight, Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { 
  format, 
  startOfDay, 
  endOfDay, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth,
  subDays
} from "date-fns";
import { tj } from "date-fns/locale";

export default function ViceDeanAttendancePage() {
  const { roles } = useAuth();
  // We check for both vice_dean and dean roles for flexibility
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all"); // today, week, month, all

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["vicedean-attendance-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, name, code, course")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course").order("name");
      return data ?? [];
    },
  });

  const groupIds = (groups as any[]).map((g) => g.id);

  const { data: attendanceData = [], isLoading: attLoading } = useQuery({
    queryKey: ["vicedean-attendance-data", groupIds.join(","), timeFilter],
    enabled: groupIds.length > 0,
    queryFn: async () => {
      const results: Record<string, { present: number; absent: number; late: number; excused: number }> = {};
      
      let startDate: string | null = null;
      let endDate: string | null = null;
      const now = new Date();

      if (timeFilter === "today") {
        startDate = format(startOfDay(now), "yyyy-MM-dd");
        endDate = format(endOfDay(now), "yyyy-MM-dd");
      } else if (timeFilter === "week") {
        startDate = format(startOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd");
        endDate = format(endOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd");
      } else if (timeFilter === "month") {
        startDate = format(startOfMonth(now), "yyyy-MM-dd");
        endDate = format(endOfMonth(now), "yyyy-MM-dd");
      }

      // Fetch all students for these groups
      const { data: allStudents } = await supabase
        .from("students")
        .select("id, group_id")
        .in("group_id", groupIds)
        .is("deleted_at", null);

      if (!allStudents) return results;

      const studentIds = allStudents.map(s => s.id);
      const groupStudentMap: Record<string, string[]> = {};
      allStudents.forEach(s => {
        if (!groupStudentMap[s.group_id]) groupStudentMap[s.group_id] = [];
        groupStudentMap[s.group_id].push(s.id);
      });

      // Fetch attendance records with date filter
      let attQuery = supabase
        .from("attendance")
        .select("status, student_id, lesson_instances!inner(lesson_date)")
        .in("student_id", studentIds);

      if (startDate && endDate) {
        attQuery = attQuery
          .gte("lesson_instances.lesson_date", startDate)
          .lte("lesson_instances.lesson_date", endDate);
      }

      const { data: allAttendance } = await attQuery;

      const studentAttendanceMap: Record<string, string[]> = {};
      (allAttendance ?? []).forEach(a => {
        if (!studentAttendanceMap[a.student_id]) studentAttendanceMap[a.student_id] = [];
        studentAttendanceMap[a.student_id].push(a.status);
      });

      groupIds.forEach(gid => {
        const sids = groupStudentMap[gid] ?? [];
        let present = 0, absent = 0, late = 0, excused = 0;

        sids.forEach(sid => {
          const statuses = studentAttendanceMap[sid] ?? [];
          statuses.forEach(status => {
            if (status === "present") present++;
            else if (status === "absent") absent++;
            else if (status === "late") late++;
            else if (status === "excused") excused++;
          });
        });

        results[gid] = { present, absent, late, excused };
      });

      return results;
    },
  });

  const isLoading = groupsLoading || attLoading;

  const rows = useMemo(() => {
    return (groups as any[]).map((g) => {
      const a = (attendanceData as any)[g.id] ?? { present: 0, absent: 0, late: 0, excused: 0 };
      const total = a.present + a.absent + a.late + a.excused;
      const rate = total > 0 ? Math.round((a.present / total) * 100) : null;
      return { ...g, ...a, total, rate };
    });
  }, [groups, attendanceData]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const q = search.toLowerCase();
      const matchSearch = r.name.toLowerCase().includes(q) || (r.code ?? "").toLowerCase().includes(q);
      const matchCourse = courseFilter === "all" || r.course.toString() === courseFilter;
      return matchSearch && matchCourse;
    });
  }, [rows, search, courseFilter]);

  const totalStats = useMemo(() => {
    return rows.reduce((acc, r) => ({
      present: acc.present + r.present,
      absent: acc.absent + r.absent,
      late: acc.late + r.late,
      total: acc.total + r.total,
    }), { present: 0, absent: 0, late: 0, total: 0 });
  }, [rows]);

  const overallRate = totalStats.total > 0 ? Math.round((totalStats.present / totalStats.total) * 100) : null;
  const courses = Array.from(new Set((groups as any[]).map((g) => g.course))).sort();

  const getRateColor = (rate: number | null) => {
    if (rate === null) return "text-slate-400";
    if (rate >= 90) return "text-emerald-600";
    if (rate >= 75) return "text-amber-600";
    return "text-rose-600";
  };

  const getRateBg = (rate: number | null) => {
    if (rate === null) return "bg-slate-100";
    if (rate >= 90) return "bg-emerald-500";
    if (rate >= 75) return "bg-amber-500";
    return "bg-rose-500";
  };

  if (!facultyId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="p-10 rounded-[40px] bg-white shadow-2xl text-center space-y-6 max-w-md border border-slate-100">
          <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
            <AlertCircle className="h-10 w-10" />
          </div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Факултет таъин нашудааст</h2>
          <p className="text-slate-500 font-medium leading-relaxed">
            Шумо ҳамчун муовини декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="premium-eyebrow flex items-center gap-2 text-indigo-500">
              <ClipboardCheck className="h-4 w-4" />
              <span>НАЗОРАТИ ДАВОМОТ</span>
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-none mt-2">Иштирок аз рӯи гурӯҳҳо</h1>
            <p className="text-slate-400 font-medium text-lg mt-2">Ҷамъбасти иштироки донишҷӯён аз рӯи тамоми гурӯҳҳои факултет.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white shadow-sm shadow-slate-200/50">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Ҷустуҷӯи гурӯҳ..."
                className="h-11 pl-10 w-[180px] bg-white/50 border-none focus-visible:ring-1 focus-visible:ring-indigo-500/20 rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={timeFilter} onValueChange={setTimeFilter}>
              <SelectTrigger className="h-11 w-[130px] bg-white/50 border-none rounded-xl font-black text-[10px] uppercase tracking-widest">
                <SelectValue placeholder="Давра" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-none shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама вақт</SelectItem>
                <SelectItem value="today" className="font-bold">Имрӯз</SelectItem>
                <SelectItem value="week" className="font-bold">Ҳафта</SelectItem>
                <SelectItem value="month" className="font-bold">Моҳ</SelectItem>
              </SelectContent>
            </Select>

            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="h-11 w-[140px] bg-white/50 border-none rounded-xl font-black text-[10px] uppercase tracking-widest">
                <SelectValue placeholder="Курс" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-none shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
                {courses.map((c) => <SelectItem key={c} value={String(c)} className="font-bold">Курс {c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Overall Stats ──────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: "Умумӣ иштирок", value: overallRate !== null ? `${overallRate}%` : "—", color: getRateColor(overallRate), desc: "Фоизи умумии давомот", icon: BarChart3 },
            { label: "Иштирок кард", value: totalStats.present.toLocaleString(), color: "text-emerald-600", desc: "Қайдҳои иштирок", icon: Users2 },
            { label: "Ғоиб шуд", value: totalStats.absent.toLocaleString(), color: "text-rose-600", desc: "Қайдҳои ғоибӣ", icon: AlertCircle },
            { label: "Дер омад", value: totalStats.late.toLocaleString(), color: "text-amber-600", desc: "Қайдҳои дер омадан", icon: TrendingDown },
          ].map((s) => (
            <div key={s.label} className="premium-card p-6 border-none shadow-xl shadow-slate-200/40 relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                  <s.icon className="h-16 w-16" />
               </div>
               <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{s.label}</p>
               <p className={cn("text-4xl font-black mt-2 tracking-tight", s.color)}>
                 {isLoading ? <Skeleton className="h-10 w-20" /> : s.value}
               </p>
               <p className="text-xs font-bold text-slate-500 mt-2">{s.desc}</p>
            </div>
          ))}
        </div>

        {/* ── Table ──────────────────────────────────────────── */}
        <div className="premium-card overflow-hidden border-none shadow-2xl shadow-slate-200/40 bg-white">
          <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
            <h3 className="font-black text-slate-800 tracking-tight flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                 <BarChart3 className="h-5 w-5 text-indigo-600" />
              </div>
              Давомот аз рӯи гурӯҳҳо ({filtered.length})
            </h3>
            {filtered.filter((r) => r.rate !== null && r.rate < 75).length > 0 && (
              <SmartBadge variant="rose" className="px-4 py-1.5 font-black text-[10px] uppercase tracking-widest flex items-center gap-2">
                <AlertCircle className="h-3 w-3" />
                {filtered.filter((r) => r.rate !== null && r.rate < 75).length} гурӯҳ дар хатар
              </SmartBadge>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50/50">
                  <th className="py-4 px-6 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Гурӯҳ</th>
                  <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Курс</th>
                  <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Иштирок</th>
                  <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Ғоиб</th>
                  <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Дер</th>
                  <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Ҳамагӣ</th>
                  <th className="py-4 px-6 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">Фоиз</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}><td colSpan={7} className="p-4"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-slate-400 font-bold italic">
                      Гурӯҳ ёфт нашуд
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id} className={cn(
                      "group transition-all hover:bg-slate-50/50",
                      r.rate !== null && r.rate < 75 ? "bg-rose-50/20" : ""
                    )}>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Users2 className="h-5 w-5 text-slate-600" />
                          </div>
                          <div>
                            <p className="font-black text-slate-800 text-sm">{r.name}</p>
                            <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{r.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-slate-100 text-slate-600 font-black text-[10px]">
                          {r.course}
                        </span>
                      </td>
                      <td className="py-4 text-center">
                        <span className="font-black text-emerald-600 tabular-nums">{r.present}</span>
                      </td>
                      <td className="py-4 text-center">
                        <span className={cn("font-black tabular-nums", r.absent > 0 ? "text-rose-600" : "text-slate-300")}>
                          {r.absent}
                        </span>
                      </td>
                      <td className="py-4 text-center">
                        <span className={cn("font-black tabular-nums", r.late > 0 ? "text-amber-600" : "text-slate-300")}>
                          {r.late}
                        </span>
                      </td>
                      <td className="py-4 text-center font-bold text-slate-500 tabular-nums">
                        {r.total}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {r.rate !== null ? (
                          <div className="flex items-center justify-end gap-4">
                            <div className="flex flex-col items-end gap-1">
                               <span className={cn("text-xs font-black tabular-nums", getRateColor(r.rate))}>
                                 {r.rate}%
                               </span>
                               <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                 <div
                                   className={cn("h-full rounded-full transition-all duration-1000", getRateBg(r.rate))}
                                   style={{ width: `${r.rate}%` }}
                                 />
                               </div>
                            </div>
                            {r.rate < 75 && (
                              <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center">
                                 <AlertCircle className="h-4 w-4 text-rose-500 animate-pulse" />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest italic">маълумот нест</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── At-risk groups ─────────────────────────────────── */}
        {!isLoading && filtered.filter((r) => r.rate !== null && r.rate < 75).length > 0 && (
          <div className="p-8 bg-rose-50 rounded-[40px] border border-rose-100/50 flex flex-col md:flex-row gap-6 shadow-2xl shadow-rose-500/5">
            <div className="w-16 h-16 rounded-[24px] bg-white flex items-center justify-center text-rose-500 shadow-xl shadow-rose-500/10 shrink-0">
              <TrendingDown className="h-8 w-8" />
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <h4 className="font-black text-xl text-rose-900 tracking-tight">Гурӯҳҳои хатарзона</h4>
                <p className="text-rose-600/70 font-medium text-sm">Давомоти ин гурӯҳҳо аз 75% пасттар аст ва диққати фавриро талаб мекунанд.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {filtered.filter((r) => r.rate !== null && r.rate < 75).map((r) => (
                  <div key={r.id} className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white text-rose-700 text-xs font-black shadow-sm border border-rose-100">
                    <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    {r.name} · {r.rate}%
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
