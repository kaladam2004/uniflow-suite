import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Cell, Legend } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ClipboardCheck, TrendingDown, Users2, BarChart3, AlertCircle, Search, ChevronRight, User } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";

interface GroupRow { id: string; name: string; code: string; course: number }
interface AttStat { present: number; absent: number; late: number; excused: number }
interface StudentAtt extends AttStat { id: string; name: string; total: number; rate: number | null }

function rateColor(rate: number | null): string {
  if (rate === null) return "hsl(var(--muted-foreground))";
  if (rate >= 90) return "hsl(160 68% 30%)";
  if (rate >= 75) return "hsl(38 84% 38%)";
  return "hsl(0 72% 44%)";
}
function rateBg(rate: number | null): string {
  if (rate === null) return "hsl(var(--muted))";
  if (rate >= 90) return "hsl(160 84% 39%)";
  if (rate >= 75) return "hsl(38 92% 50%)";
  return "hsl(0 84% 60%)";
}
function rateBadgeBg(rate: number | null): string {
  if (rate === null) return "hsl(var(--muted))";
  if (rate >= 90) return "hsl(160 70% 36% / 0.12)";
  if (rate >= 75) return "hsl(38 92% 50% / 0.12)";
  return "hsl(0 78% 52% / 0.1)";
}

export default function DeanAttendancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all");

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["dean-attendance-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => (await supabase.from("groups").select("id, name, code, course").eq("faculty_id", facultyId!).is("deleted_at", null).order("course").order("name")).data as GroupRow[] ?? [],
  });

  const groupIds = groups.map((g) => g.id);

  const { data: attendanceData, isLoading: attLoading } = useQuery({
    queryKey: ["dean-attendance-data", groupIds.join(","), timeFilter],
    enabled: groupIds.length > 0,
    queryFn: async () => {
      const groupStats: Record<string, AttStat> = {};
      const studentsByGroup: Record<string, StudentAtt[]> = {};
      let startDate: string | null = null, endDate: string | null = null;
      const now = new Date();
      if (timeFilter === "today") { startDate = format(startOfDay(now), "yyyy-MM-dd"); endDate = format(endOfDay(now), "yyyy-MM-dd"); }
      else if (timeFilter === "week") { startDate = format(startOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd"); endDate = format(endOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd"); }
      else if (timeFilter === "month") { startDate = format(startOfMonth(now), "yyyy-MM-dd"); endDate = format(endOfMonth(now), "yyyy-MM-dd"); }

      const { data: allStudents } = await supabase.from("students").select("id, group_id, profile:profiles!students_profile_fkey(first_name, last_name)").in("group_id", groupIds).is("deleted_at", null);
      if (!allStudents) return { groupStats, studentsByGroup };

      const studentIds = allStudents.map((s) => s.id);
      const groupStudentMap: Record<string, typeof allStudents> = {};
      allStudents.forEach((s) => { if (!groupStudentMap[s.group_id]) groupStudentMap[s.group_id] = []; groupStudentMap[s.group_id].push(s); });

      let attQuery = supabase.from("attendance").select("status, student_id, lesson_instances!inner(lesson_date)").in("student_id", studentIds);
      if (startDate && endDate) attQuery = attQuery.gte("lesson_instances.lesson_date", startDate).lte("lesson_instances.lesson_date", endDate);
      const { data: allAttendance } = await attQuery;

      const studentAttendanceMap: Record<string, string[]> = {};
      (allAttendance ?? []).forEach((a) => { if (!studentAttendanceMap[a.student_id]) studentAttendanceMap[a.student_id] = []; studentAttendanceMap[a.student_id].push(a.status); });

      groupIds.forEach((gid) => {
        const sids = groupStudentMap[gid] ?? [];
        let present = 0, absent = 0, late = 0, excused = 0;
        const studentRows: StudentAtt[] = sids.map((s) => {
          let sp = 0, sa = 0, sl = 0, se = 0;
          (studentAttendanceMap[s.id] ?? []).forEach((status) => {
            if (status === "present") { sp++; present++; }
            else if (status === "absent") { sa++; absent++; }
            else if (status === "late") { sl++; late++; }
            else if (status === "excused") { se++; excused++; }
          });
          const stotal = sp + sa + sl + se;
          return {
            id: s.id, name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
            present: sp, absent: sa, late: sl, excused: se, total: stotal,
            rate: stotal > 0 ? Math.round((sp / stotal) * 100) : null,
          };
        });
        studentRows.sort((a, b) => (a.rate ?? -1) - (b.rate ?? -1));
        studentsByGroup[gid] = studentRows;
        groupStats[gid] = { present, absent, late, excused };
      });
      return { groupStats, studentsByGroup };
    },
  });

  const isLoading = groupsLoading || attLoading;
  const [selectedGroup, setSelectedGroup] = useState<GroupRow | null>(null);

  const rows = useMemo(() => groups.map((g) => {
    const a = attendanceData?.groupStats[g.id] ?? { present: 0, absent: 0, late: 0, excused: 0 };
    const total = a.present + a.absent + a.late + a.excused;
    const rate = total > 0 ? Math.round((a.present / total) * 100) : null;
    return { ...g, ...a, total, rate };
  }), [groups, attendanceData]);

  const filtered = useMemo(() => rows.filter((r) => {
    const q = search.toLowerCase();
    return (r.name.toLowerCase().includes(q) || (r.code ?? "").toLowerCase().includes(q)) && (courseFilter === "all" || String(r.course) === courseFilter);
  }), [rows, search, courseFilter]);

  const totalStats = useMemo(() => rows.reduce((acc, r) => ({
    present: acc.present + r.present, absent: acc.absent + r.absent, late: acc.late + r.late, total: acc.total + r.total,
  }), { present: 0, absent: 0, late: 0, total: 0 }), [rows]);

  const overallRate = totalStats.total > 0 ? Math.round((totalStats.present / totalStats.total) * 100) : null;

  const chartData = useMemo(() => rows
    .filter((r) => r.rate !== null)
    .map((r) => ({ name: r.name, rate: r.rate, absent: r.absent, present: r.present }))
    .sort((a, b) => b.rate! - a.rate!)
    .slice(0, 15), [rows]);

  const courses = [...new Set(groups.map((g) => g.course))].sort();
  const riskyGroups = filtered.filter((r) => r.rate !== null && r.rate < 75);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Давомоти факултет</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷамъбасти иштироки донишҷӯён аз рӯи тамоми гурӯҳҳо</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯи гурӯҳ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 w-[170px] text-[12.5px] rounded-xl outline-none" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <Select value={timeFilter} onValueChange={setTimeFilter}>
            <SelectTrigger className="h-9 w-[120px] rounded-xl text-[12.5px]"><SelectValue placeholder="Давра" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Ҳама вақт</SelectItem><SelectItem value="today">Имрӯз</SelectItem><SelectItem value="week">Ҳафта</SelectItem><SelectItem value="month">Моҳ</SelectItem></SelectContent>
          </Select>
          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger className="h-9 w-[130px] rounded-xl text-[12.5px]"><SelectValue placeholder="Курс" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Ҳама курсҳо</SelectItem>{courses.map((c) => <SelectItem key={c} value={String(c)}>Курс {c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Умумӣ иштирок", value: overallRate !== null ? `${overallRate}%` : "—", color: rateColor(overallRate) },
          { label: "Иштирок кард", value: totalStats.present.toLocaleString(), color: "hsl(160 68% 30%)" },
          { label: "Ғоиб шуд", value: totalStats.absent.toLocaleString(), color: "hsl(0 72% 44%)" },
          { label: "Дер омад", value: totalStats.late.toLocaleString(), color: "hsl(38 84% 38%)" },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            <p className="text-[22px] font-bold tabular-nums mt-1" style={{ color: isLoading ? "hsl(var(--muted-foreground))" : s.color }}>{isLoading ? "—" : s.value}</p>
          </div>
        ))}
      </div>

      {/* Chart Section */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <BarChart3 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Давомоти гурӯҳҳо (Топ 15)</h2>
        </div>
        <div className="p-5">
          {isLoading ? (
            <Skeleton className="h-[240px] w-full rounded-2xl" />
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval={0} angle={-15} textAnchor="end" />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[0, 100]} />
                <ChartTooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }} cursor={{ fill: "hsl(var(--muted))" }} />
                <Bar dataKey="rate" name="Фоизи давомот" radius={[6, 6, 0, 0]} maxBarSize={30}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={entry.rate! >= 90 ? "hsl(160 84% 39%)" : entry.rate! >= 75 ? "hsl(38 92% 50%)" : "hsl(0 84% 60%)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот барои таҳлил кифоя нест</div>
          )}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <BarChart3 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />Давомот аз рӯи гурӯҳҳо ({filtered.length})
          </h3>
          {riskyGroups.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
              <AlertCircle className="h-3 w-3" />{riskyGroups.length} гурӯҳ хатарзона
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Иштирок</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Ғоиб</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Дер</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамагӣ</th>
              <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Фоиз</th>
              <th className="w-8" />
            </tr></thead>
            <tbody>
              {isLoading ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={8} className="p-4"><Skeleton className="h-8 w-full rounded-xl" /></td></tr>)
              : filtered.length === 0 ? <tr><td colSpan={8} className="py-16 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ ёфт нашуд</td></tr>
              : filtered.map((r) => (
                <tr key={r.id} className="group cursor-pointer transition-colors" onClick={() => setSelectedGroup(r)}
                  style={{ borderBottom: "1px solid hsl(var(--border))", background: r.rate !== null && r.rate < 75 ? "hsl(0 78% 52% / 0.04)" : undefined }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = r.rate !== null && r.rate < 75 ? "hsl(0 78% 52% / 0.04)" : "transparent"; }}>
                  <td className="p-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}><Users2 className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} /></div>
                      <div>
                        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.name}</p>
                        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-center"><span className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[11px] font-bold" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{r.course}</span></td>
                  <td className="p-4 text-center text-[13px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{r.present}</td>
                  <td className="p-4 text-center text-[13px] font-bold" style={{ color: r.absent > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>{r.absent}</td>
                  <td className="p-4 text-center text-[13px] font-bold" style={{ color: r.late > 0 ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }}>{r.late}</td>
                  <td className="p-4 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.total}</td>
                  <td className="p-4">
                    {r.rate !== null ? (
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 rounded-full overflow-hidden max-w-[70px] flex-1" style={{ background: "hsl(var(--muted))" }}>
                          <div className="h-full rounded-full" style={{ width: `${r.rate}%`, background: rateBg(r.rate) }} />
                        </div>
                        <span className="text-[12px] font-bold tabular-nums" style={{ color: rateColor(r.rate) }}>{r.rate}%</span>
                        {r.rate < 75 && <AlertCircle className="h-3.5 w-3.5" style={{ color: "hsl(0 84% 60%)" }} />}
                      </div>
                    ) : <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>маълумот нест</span>}
                  </td>
                  <td className="pr-4">
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>


      {!isLoading && riskyGroups.length > 0 && (
        <div className="p-5 rounded-2xl flex gap-4" style={{ background: "hsl(0 78% 52% / 0.06)", border: "1px solid hsl(0 72% 44% / 0.2)" }}>
          <div className="h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--card))" }}>
            <TrendingDown className="h-5.5 w-5.5" style={{ color: "hsl(0 72% 44%)" }} />
          </div>
          <div>
            <h4 className="text-[12px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(0 72% 44%)" }}>Гурӯҳҳои хатарзона (давомот &lt; 75%)</h4>
            <div className="flex flex-wrap gap-2">
              {riskyGroups.map((r) => (
                <span key={r.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-semibold" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                  {r.name} — {r.rate}%
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <Sheet open={!!selectedGroup} onOpenChange={(o) => !o && setSelectedGroup(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selectedGroup && (() => {
            const students = attendanceData?.studentsByGroup[selectedGroup.id] ?? [];
            const groupRate = rows.find((r) => r.id === selectedGroup.id)?.rate ?? null;
            return (
              <>
                <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                      <Users2 className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                    </div>
                    <div className="min-w-0 text-left">
                      <SheetTitle className="text-[16px] font-bold text-left">{selectedGroup.name}</SheetTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{selectedGroup.code} · Курс {selectedGroup.course}</span>
                        {groupRate !== null && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: rateBadgeBg(groupRate), color: rateColor(groupRate) }}>{groupRate}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-2">
                  {students.length === 0 ? (
                    <p className="text-[13px] text-center py-10" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
                  ) : students.map((s) => (
                    <div key={s.id} className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--card))" }}>
                            <User className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          </div>
                          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name}</p>
                        </div>
                        {s.rate !== null ? (
                          <span className="text-[12px] font-bold tabular-nums flex-shrink-0" style={{ color: rateColor(s.rate) }}>{s.rate}%</span>
                        ) : (
                          <span className="text-[11px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>маълумот нест</span>
                        )}
                      </div>
                      {s.total > 0 && (
                        <div className="flex items-center gap-3 mt-2 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          <span>Ҳозир: <b style={{ color: "hsl(160 68% 30%)" }}>{s.present}</b></span>
                          <span>Ғоиб: <b style={{ color: s.absent > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>{s.absent}</b></span>
                          <span>Дер: <b style={{ color: s.late > 0 ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }}>{s.late}</b></span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}
