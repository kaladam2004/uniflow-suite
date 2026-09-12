import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  TrendingUp, Users, Award, Search, ChevronRight,
  RefreshCw, Star, ShieldAlert, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Cell, Legend } from "recharts";

interface GroupPerformance {
  id: string; name: string; course: number;
  totalStudents: number; withGrades: number;
  avgGpa: number | null; passRate: number | null; atRiskCount: number;
}

const CHART_TOOLTIP_STYLE = {
  contentStyle: { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "hsl(var(--foreground))", fontWeight: 600 },
};

export default function DeanPerformancePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const isAdmin = roles.some((r) => r.role === "super_admin");
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [rows, setRows] = useState<GroupPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const fetchPerformance = useCallback(async () => {
    if (!facultyId && !isAdmin) { setLoading(false); return; }
    try {
      setLoading(true);
      let groupsQuery = supabase.from("groups").select("id, name, course").is("deleted_at", null);
      if (facultyId) groupsQuery = groupsQuery.eq("faculty_id", facultyId);
      const { data: groups, error: groupsError } = await groupsQuery.order("course").order("name");
      if (groupsError) throw groupsError;
      if (!groups || groups.length === 0) { setRows([]); return; }

      const risksQuery = supabase.from("risk_alerts").select("student_id, student:students!inner(faculty_id)").eq("is_resolved", false);
      const resultsQuery = supabase.from("final_results").select("student_id, final_score, is_passed, student:students!inner(faculty_id)").order("created_at", { ascending: false }).limit(10000);
      const studentsQuery = supabase.from("students").select("id, group_id").is("deleted_at", null);
      if (facultyId) {
        risksQuery.eq("student.faculty_id", facultyId);
        resultsQuery.eq("student.faculty_id", facultyId);
        studentsQuery.eq("faculty_id", facultyId);
      }

      const [{ data: allStudents, error: studentsError }, { data: allRisks }, { data: allResults }] = await Promise.all([studentsQuery, risksQuery, resultsQuery]);
      if (studentsError) throw studentsError;

      const riskSet = new Set((allRisks ?? []).map((r) => r.student_id));
      const resultsData = allResults ?? [];

      const enriched: GroupPerformance[] = groups.map((g) => {
        const groupStudents = (allStudents ?? []).filter((s) => s.group_id === g.id);
        const studentIds = groupStudents.map((s) => s.id);
        const groupResults = resultsData.filter((r) => studentIds.includes(r.student_id));

        let avgGpa: number | null = null, passRate: number | null = null;
        const validResults = groupResults.filter((r) => r.final_score != null);
        if (validResults.length > 0) {
          avgGpa = validResults.reduce((acc, r) => acc + Number(r.final_score), 0) / validResults.length;
          const passedCount = validResults.filter((r) => r.is_passed === true || Number(r.final_score) >= 50).length;
          passRate = (passedCount / validResults.length) * 100;
        }

        return {
          id: g.id, name: g.name, course: g.course, totalStudents: studentIds.length,
          withGrades: validResults.length, avgGpa, passRate,
          atRiskCount: studentIds.filter((sid) => riskSet.has(sid)).length,
        };
      });
      setRows(enriched);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатогӣ ҳангоми ҳисобкунии натиҷаҳо");
    } finally { setLoading(false); }
  }, [facultyId, isAdmin]);

  useEffect(() => { void fetchPerformance(); }, [fetchPerformance]);

  const filteredRows = useMemo(() => rows.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
    const matchesCourse = courseFilter === "all" || String(r.course) === courseFilter;
    return matchesSearch && matchesCourse;
  }), [rows, search, courseFilter]);

  const stats = useMemo(() => {
    const validRows = rows.filter((r) => r.avgGpa !== null);
    if (!validRows.length) return { avgGpa: 0, avgPassRate: 0, topGroup: "—", totalAtRisk: 0 };
    return {
      avgGpa: validRows.reduce((acc, r) => acc + (r.avgGpa ?? 0), 0) / validRows.length,
      avgPassRate: validRows.reduce((acc, r) => acc + (r.passRate ?? 0), 0) / validRows.length,
      topGroup: [...validRows].sort((a, b) => (b.avgGpa ?? 0) - (a.avgGpa ?? 0))[0]?.name ?? "—",
      totalAtRisk: rows.reduce((acc, r) => acc + r.atRiskCount, 0),
    };
  }, [rows]);

  const chartData = useMemo(() => rows
    .filter((r) => r.avgGpa !== null)
    .map((r) => ({ name: r.name, gpa: Number((r.avgGpa ?? 0).toFixed(2)), passRate: Number((r.passRate ?? 0).toFixed(0)) }))
    .sort((a, b) => b.gpa - a.gpa)
    .slice(0, 10), [rows]);

  const tierCounts = useMemo(() => {
    const scored = rows.filter((r) => r.avgGpa !== null);
    return {
      excellent: scored.filter((r) => (r.avgGpa ?? 0) >= 75).length,
      normal: scored.filter((r) => (r.avgGpa ?? 0) >= 50 && (r.avgGpa ?? 0) < 75).length,
      risk: scored.filter((r) => (r.avgGpa ?? 0) < 50).length,
      noData: rows.length - scored.length,
      total: rows.length,
    };
  }, [rows]);

  const courseStats = useMemo(() => {
    const courses = [...new Set(rows.map((r) => r.course))].sort((a, b) => a - b);
    return courses.map((course) => {
      const group = rows.filter((r) => r.course === course);
      const scored = group.filter((r) => r.avgGpa !== null);
      const avgGpa = scored.length ? scored.reduce((acc, r) => acc + (r.avgGpa ?? 0), 0) / scored.length : null;
      const avgPassRate = scored.length ? scored.reduce((acc, r) => acc + (r.passRate ?? 0), 0) / scored.length : null;
      const atRisk = group.reduce((acc, r) => acc + r.atRiskCount, 0);
      return { course, groupCount: group.length, avgGpa, avgPassRate, atRisk };
    });
  }, [rows]);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Таҳлили пешрафт</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Мониторинги академии гурӯҳҳо аз рӯи GPA ва муваффақият</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => void fetchPerformance()} className="h-9 w-9 rounded-xl" disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
          <Button size="sm" onClick={() => navigate(`/${base}/reports`)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <FileText className="h-3.5 w-3.5" />Гузоришҳо
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Star, label: "GPA-и миёна", value: stats.avgGpa.toFixed(2) },
          { icon: TrendingUp, label: "Муваффақият", value: `${stats.avgPassRate.toFixed(0)}%` },
          { icon: ShieldAlert, label: "Хатарҳо", value: stats.totalAtRisk },
          { icon: Award, label: "Беҳтарин гурӯҳ", value: stats.topGroup },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <s.icon style={{ width: 16, height: 16, color: "hsl(258 76% 50%)" }} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[18px] font-bold tabular-nums leading-none truncate" style={{ color: "hsl(var(--foreground))" }}>{loading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {!loading && tierCounts.total > 0 && (
        <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тақсимоти умумии гурӯҳҳо</h2>
            <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{tierCounts.total} гурӯҳ</span>
          </div>
          <div className="h-3 w-full rounded-full overflow-hidden flex" style={{ background: "hsl(var(--muted))" }}>
            {tierCounts.excellent > 0 && <div style={{ width: `${(tierCounts.excellent / tierCounts.total) * 100}%`, background: "hsl(160 84% 39%)" }} />}
            {tierCounts.normal > 0 && <div style={{ width: `${(tierCounts.normal / tierCounts.total) * 100}%`, background: "hsl(258 83% 58%)" }} />}
            {tierCounts.risk > 0 && <div style={{ width: `${(tierCounts.risk / tierCounts.total) * 100}%`, background: "hsl(0 84% 60%)" }} />}
            {tierCounts.noData > 0 && <div style={{ width: `${(tierCounts.noData / tierCounts.total) * 100}%`, background: "hsl(var(--border))" }} />}
          </div>
          <div className="flex items-center gap-4 flex-wrap mt-3 text-[11.5px]">
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(160 84% 39%)" }} />Аъло (≥75): <b>{tierCounts.excellent}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(258 83% 58%)" }} />Мӯътадил (50–74): <b>{tierCounts.normal}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(0 84% 60%)" }} />Хатарнок (&lt;50): <b>{tierCounts.risk}</b></span>
            {tierCounts.noData > 0 && <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(var(--border))" }} />Бе баҳо: <b>{tierCounts.noData}</b></span>}
          </div>
        </div>
      )}

      {!loading && courseStats.length > 0 && (
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(courseStats.length, 5)}, minmax(0, 1fr))` }}>
          {courseStats.map((c) => (
            <div key={c.course} className="p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Курси {c.course} · {c.groupCount} гурӯҳ</p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-[19px] font-bold tabular-nums" style={{ color: c.avgGpa == null ? "hsl(var(--muted-foreground))" : c.avgGpa >= 75 ? "hsl(160 68% 30%)" : c.avgGpa >= 50 ? "hsl(258 76% 50%)" : "hsl(0 72% 44%)" }}>
                  {c.avgGpa?.toFixed(1) ?? "—"}
                </span>
                <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</span>
              </div>
              <div className="flex items-center justify-between mt-2 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                <span>{c.avgPassRate?.toFixed(0) ?? 0}% муваффақ</span>
                {c.atRisk > 0 && <span className="font-bold" style={{ color: "hsl(0 72% 44%)" }}>{c.atRisk} хатар</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>GPA ва фоизи муваффақият (Топ 10 гурӯҳ)</h2>
        </div>
        <div className="p-5">
          {loading ? (
            <Skeleton className="h-[240px] w-full rounded-2xl" />
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval={0} angle={-15} textAnchor="end" />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} domain={[0, 100]} />
                <ChartTooltip {...CHART_TOOLTIP_STYLE} cursor={{ fill: "hsl(var(--muted))" }} />
                <Legend wrapperStyle={{ fontSize: 11.5 }} formatter={(v) => v === "gpa" ? "GPA" : "Фоизи муваффақият"} />
                <Bar dataKey="gpa" name="gpa" radius={[6, 6, 0, 0]} maxBarSize={26}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={entry.gpa >= 75 ? "hsl(160 84% 39%)" : entry.gpa >= 50 ? "hsl(258 83% 58%)" : "hsl(0 84% 60%)"} />
                  ))}
                </Bar>
                <Bar dataKey="passRate" name="passRate" radius={[6, 6, 0, 0]} maxBarSize={26} fill="hsl(217 91% 60%)" fillOpacity={0.55} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот барои таҳлил кифоя нест</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯи гурӯҳ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
        </div>
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="h-9 w-[160px] rounded-xl text-[12.5px]"><SelectValue placeholder="Курс" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама курсҳо</SelectItem>{[1,2,3,4,5].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : filteredRows.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Маълумот ёфт нашуд</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRows.map((r) => (
            <div key={r.id} onClick={() => navigate(`/${base}/groups/${r.id}`)} className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl flex-wrap sm:flex-nowrap cursor-pointer hover:shadow-sm transition-all" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Users className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div className="min-w-[120px]">
                <p className="text-[13.5px] font-semibold transition-colors group-hover:text-[hsl(258,76%,50%)]" style={{ color: "hsl(var(--foreground))" }}>{r.name}</p>
                <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{r.course}-курс</p>
              </div>
              <div className="flex-shrink-0 min-w-[90px]">
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.totalStudents}</p>
                <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>донишҷӯ</p>
              </div>
              <div className="flex-shrink-0 w-16 text-right">
                <span className="text-[15px] font-bold tabular-nums" style={{ color: r.avgGpa == null ? "hsl(var(--muted-foreground))" : r.avgGpa >= 75 ? "hsl(160 68% 30%)" : r.avgGpa >= 50 ? "hsl(258 76% 50%)" : "hsl(0 72% 44%)" }}>
                  {r.avgGpa?.toFixed(2) ?? "—"}
                </span>
                <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</p>
              </div>
              <div className="flex-1 min-w-[120px]">
                <div className="flex justify-between text-[10px] font-semibold uppercase tracking-widest mb-1">
                  <span style={{ color: "hsl(var(--foreground))" }}>{r.passRate?.toFixed(0) ?? 0}%</span>
                  <span style={{ color: "hsl(var(--muted-foreground))" }}>{r.withGrades} баҳо</span>
                </div>
                <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${r.passRate ?? 0}%`, background: (r.passRate ?? 0) >= 80 ? "hsl(160 84% 39%)" : (r.passRate ?? 0) >= 50 ? "hsl(258 83% 58%)" : "hsl(0 84% 60%)" }} />
                </div>
              </div>
              <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg flex-shrink-0"
                style={r.atRiskCount > 0
                  ? { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }
                  : r.avgGpa != null ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" } : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                {r.atRiskCount > 0 ? `${r.atRiskCount} хатар` : r.avgGpa != null ? "мӯътадил" : "бе баҳо"}
              </span>
              <div className="h-8 w-8 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors group-hover:bg-[hsl(var(--accent))]">
                <ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
