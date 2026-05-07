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
  endOfMonth 
} from "date-fns";

export default function DeanAttendancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all"); // today, week, month, all

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["dean-attendance-groups", facultyId],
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
    queryKey: ["dean-attendance-data", groupIds.join(","), timeFilter],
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

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ClipboardCheck className="h-3 w-3 mr-1" />
              Назорати давомот
            </div>
            <h1 className="premium-h1">Давомоти факултет</h1>
            <p className="premium-subtitle">Ҷамъбасти иштироки донишҷӯён аз рӯи тамоми гурӯҳҳои факултет.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯи гурӯҳ..."
                className="h-10 pl-10 w-[180px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <Select value={timeFilter} onValueChange={setTimeFilter}>
              <SelectTrigger className="h-10 w-[120px] bg-white/60 border-none rounded-xl font-bold text-xs">
                <SelectValue placeholder="Давра" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама вақт</SelectItem>
                <SelectItem value="today">Имрӯз</SelectItem>
                <SelectItem value="week">Ҳафта</SelectItem>
                <SelectItem value="month">Моҳ</SelectItem>
              </SelectContent>
            </Select>

            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="h-10 w-[130px] bg-white/60 border-none rounded-xl font-bold text-xs">
                <SelectValue placeholder="Курс" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама курсҳо</SelectItem>
                {courses.map((c) => <SelectItem key={c} value={String(c)}>Курс {c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Overall Stats ──────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Умумӣ иштирок", value: overallRate !== null ? `${overallRate}%` : "—", color: getRateColor(overallRate), desc: "Фоизи умумии давомот" },
            { label: "Иштирок кард", value: totalStats.present.toLocaleString(), color: "text-emerald-600", desc: "Қайдҳои иштирок" },
            { label: "Ғоиб шуд", value: totalStats.absent.toLocaleString(), color: "text-rose-600", desc: "Қайдҳои ғоибӣ" },
            { label: "Дер омад", value: totalStats.late.toLocaleString(), color: "text-amber-600", desc: "Қайдҳои дер омадан" },
          ].map((s) => (
            <div key={s.label} className="premium-card p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <p className={cn("text-3xl font-black mt-1", s.color)}>
                {isLoading ? "—" : s.value}
              </p>
              <p className="text-[10px] text-muted-foreground mt-1">{s.desc}</p>
            </div>
          ))}
        </div>

        {/* ── Table ──────────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50 flex items-center justify-between">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Давомот аз рӯи гурӯҳҳо ({filtered.length})
            </h3>
            {filtered.filter((r) => r.rate !== null && r.rate < 75).length > 0 && (
              <SmartBadge variant="rose" className="text-[9px] flex items-center gap-1">
                <AlertCircle className="h-2.5 w-2.5" />
                {filtered.filter((r) => r.rate !== null && r.rate < 75).length} гурӯҳ хатарзона
              </SmartBadge>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Гурӯҳ</th>
                  <th className="text-center">Курс</th>
                  <th className="text-center">Иштирок</th>
                  <th className="text-center">Ғоиб</th>
                  <th className="text-center">Дер</th>
                  <th className="text-center">Ҳамагӣ</th>
                  <th>Фоиз</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}><td colSpan={7}><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-muted-foreground italic">
                      Гурӯҳ ёфт нашуд
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id} className={cn(
                      "group transition-colors",
                      r.rate !== null && r.rate < 75 ? "bg-rose-50/30 hover:bg-rose-50/60" : "hover:bg-slate-50/50"
                    )}>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center">
                            <Users2 className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-bold text-sm group-hover:text-primary transition-colors">{r.name}</p>
                            <p className="text-[10px] text-muted-foreground">{r.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-center">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-600 font-black text-xs">
                          {r.course}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className="font-black text-emerald-600">{r.present}</span>
                      </td>
                      <td className="text-center">
                        <span className={cn("font-black", r.absent > 0 ? "text-rose-600" : "text-slate-400")}>
                          {r.absent}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className={cn("font-black", r.late > 0 ? "text-amber-600" : "text-slate-400")}>
                          {r.late}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className="font-medium text-sm text-slate-600">{r.total}</span>
                      </td>
                      <td>
                        {r.rate !== null ? (
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden max-w-[80px]">
                              <div
                                className={cn("h-full rounded-full transition-all", getRateBg(r.rate))}
                                style={{ width: `${r.rate}%` }}
                              />
                            </div>
                            <span className={cn("text-xs font-black tabular-nums", getRateColor(r.rate))}>
                              {r.rate}%
                            </span>
                            {r.rate < 75 && (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">маълумот нест</span>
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
          <div className="p-5 bg-rose-50 rounded-[32px] border border-rose-100 flex gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-rose-500 shadow-sm shrink-0">
              <TrendingDown className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-black text-sm text-rose-900 uppercase tracking-widest mb-2">Гурӯҳҳои хатарзона (давомот &lt; 75%)</h4>
              <div className="flex flex-wrap gap-2">
                {filtered.filter((r) => r.rate !== null && r.rate < 75).map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-100 text-rose-800 text-[11px] font-bold">
                    {r.name} — {r.rate}%
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
