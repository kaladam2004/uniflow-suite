import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  TrendingUp, Users, Award, 
  Target, Search, Filter, 
  Download, ChevronRight,
  GraduationCap, BarChart3,
  ArrowUpRight, Info, AlertTriangle, RefreshCw,
  Activity, Star, ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge, SmartCard, SmartTable, SmartStatCard } from "@/components/smart";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";

interface GroupPerformance {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  withGrades: number;
  avgGpa: number | null;
  passRate: number | null;
  atRiskCount: number;
}

export default function DeanPerformancePage() {
  const { roles } = useAuth();
  const isAdmin = roles.some(r => r.role === "super_admin");
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;
  
  const [rows, setRows] = useState<GroupPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const fetchPerformance = async () => {
    // If no facultyId and not admin, we can't show anything
    if (!facultyId && !isAdmin) {
      console.warn("No facultyId found and user is not an admin.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      console.log("Fetching performance for faculty:", facultyId);
      
      // 1. Fetch groups
      let groupsQuery = supabase
        .from("groups")
        .select("id, name, course")
        .is("deleted_at", null);
      
      if (facultyId) {
        groupsQuery = groupsQuery.eq("faculty_id", facultyId);
      }

      const { data: groups, error: groupsError } = await groupsQuery
        .order("course")
        .order("name");

      if (groupsError) throw groupsError;
      if (!groups || groups.length === 0) {
        console.log("No groups found.");
        setRows([]);
        return;
      }

      // 2. Fetch results and risks in parallel
      const risksQuery = supabase
        .from("risk_alerts")
        .select("student_id, student:students!inner(faculty_id)")
        .eq("is_resolved", false);
      
      const resultsQuery = supabase
        .from("final_results")
        .select("student_id, final_score, is_passed, student:students!inner(faculty_id)")
        .order("created_at", { ascending: false })
        .limit(10000);
      
      const studentsQuery = supabase
        .from("students")
        .select("id, group_id")
        .is("deleted_at", null);

      if (facultyId) {
        risksQuery.eq("student.faculty_id", facultyId);
        resultsQuery.eq("student.faculty_id", facultyId);
        studentsQuery.eq("faculty_id", facultyId);
      }

      const [
        { data: allStudents, error: studentsError },
        { data: allRisks, error: risksError },
        { data: allResults, error: resultsError }
      ] = await Promise.all([
        studentsQuery,
        risksQuery,
        resultsQuery
      ]);

      if (studentsError) throw studentsError;
      if (risksError) console.warn("Risks fetch error:", risksError);
      if (resultsError) console.warn("Results fetch error:", resultsError);

      const riskSet = new Set((allRisks || []).map(r => r.student_id));
      const resultsData = allResults || [];

      // 3. Calculate group-level analytics
      const enriched: GroupPerformance[] = groups.map(g => {
        const groupStudents = (allStudents || []).filter(s => s.group_id === g.id);
        const studentIds = groupStudents.map(s => s.id);
        
        // Filter results for this group
        const groupResults = resultsData.filter(r => studentIds.includes(r.student_id));
        
        let avgGpa: number | null = null;
        let passRate: number | null = null;

        if (groupResults.length > 0) {
          const validResults = groupResults.filter(r => r.final_score != null);
          if (validResults.length > 0) {
            avgGpa = validResults.reduce((acc, r) => acc + Number(r.final_score), 0) / validResults.length;
            const passedCount = validResults.filter(r => r.is_passed === true || Number(r.final_score) >= 50).length;
            passRate = (passedCount / validResults.length) * 100;
          }
        }

        const atRiskCount = studentIds.filter(sid => riskSet.has(sid)).length;

        return {
          id: g.id,
          name: g.name,
          course: g.course,
          totalStudents: studentIds.length,
          withGrades: groupResults.filter(r => r.final_score != null).length,
          avgGpa,
          passRate,
          atRiskCount
        };
      });

      setRows(enriched);
    } catch (error: any) {
      console.error("Performance fetch error:", error);
      toast.error("Хатогӣ ҳангоми ҳисобкунии натиҷаҳо");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPerformance();
  }, [facultyId, isAdmin]);

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
      const matchesCourse = courseFilter === "all" || r.course.toString() === courseFilter;
      return matchesSearch && matchesCourse;
    });
  }, [rows, search, courseFilter]);

  const stats = useMemo(() => {
    const validRows = rows.filter(r => r.avgGpa !== null);
    if (!validRows.length) return { avgGpa: 0, avgPassRate: 0, topGroup: "—", totalAtRisk: 0 };

    const avgGpa = validRows.reduce((acc, r) => acc + (r.avgGpa || 0), 0) / validRows.length;
    const avgPassRate = validRows.reduce((acc, r) => acc + (r.passRate || 0), 0) / validRows.length;
    const topGroup = [...validRows].sort((a, b) => (b.avgGpa || 0) - (a.avgGpa || 0))[0]?.name;
    const totalAtRisk = rows.reduce((acc, r) => acc + r.atRiskCount, 0);

    return { avgGpa, avgPassRate, topGroup, totalAtRisk };
  }, [rows]);

  const chartData = useMemo(() => {
    return rows
      .filter(r => r.avgGpa !== null)
      .map(r => ({
        name: r.name,
        gpa: Number(r.avgGpa?.toFixed(2) || 0),
        passRate: Number(r.passRate?.toFixed(0) || 0)
      }))
      .sort((a, b) => b.gpa - a.gpa)
      .slice(0, 10);
  }, [rows]);

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      
      {/* ── Header Section ────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100 shadow-sm">
            <Activity className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-800">Таҳлили пешрафт</h1>
            <p className="text-sm font-medium text-slate-500 italic">Мониторинги академии гурӯҳҳои академӣ</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
           <Button 
            onClick={() => fetchPerformance()} 
            variant="outline" 
            className="h-11 px-4 rounded-xl border-slate-200 bg-white hover:bg-slate-50 font-bold transition-all gap-2"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Навсозӣ
          </Button>
          <Button className="h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 font-bold gap-2">
            <Download className="h-4 w-4" />
            Гузориш (PDF)
          </Button>
        </div>
      </div>

      {/* ── Stats Overview ────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SmartStatCard label="GPA-и миёна" value={stats.avgGpa.toFixed(2)} icon={Star} tone="indigo" />
        <SmartStatCard label="Муваффақият" value={`${stats.avgPassRate.toFixed(0)}%`} icon={TrendingUp} tone="emerald" />
        <SmartStatCard label="Хатарҳо" value={stats.totalAtRisk} icon={ShieldAlert} tone="rose" />
        <SmartStatCard label="Беҳтарин гурӯҳ" value={stats.topGroup} icon={Award} tone="violet" />
      </div>

      {/* ── Analytics Chart ────────────────────────────────── */}
      <SmartCard title="Тақсимоти GPA (Топ 10 гурӯҳ)" number="00" className="border-none shadow-2xl shadow-slate-200/20 rounded-[32px]">
        <div className="h-[280px] w-full pt-4">
          {loading ? (
             <Skeleton className="h-full w-full rounded-2xl" />
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: "#64748b" }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: "#64748b" }}
                  domain={[0, 100]}
                />
                <ChartTooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', fontSize: '12px', fontWeight: 800 }}
                />
                <Bar dataKey="gpa" radius={[8, 8, 0, 0]} barSize={32}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.gpa >= 75 ? "#10b981" : entry.gpa >= 50 ? "#6366f1" : "#f43f5e"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 font-bold italic text-sm">
              Маълумот барои таҳлил кифоя нест
            </div>
          )}
        </div>
      </SmartCard>

      {/* ── Filters ───────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row items-center gap-4 bg-white border border-slate-100 p-3 rounded-[28px] shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Ҷустуҷӯ бо номи гурӯҳ..."
            className="h-12 pl-11 bg-slate-50/50 border-none rounded-2xl font-bold focus-visible:ring-1 focus-visible:ring-indigo-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="h-12 w-full lg:w-56 bg-slate-50/50 border-none rounded-2xl font-bold text-xs">
            <SelectValue placeholder="Интихоби курс" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl border-none shadow-2xl">
            <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
            {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()} className="font-bold">{c}-ум курс</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* ── Performance Table ──────────────────────────────── */}
      <SmartCard 
        title="Нишондиҳандаҳои академӣ аз рӯи гурӯҳҳо" 
        number="01" 
        flush
        className="border-none shadow-2xl shadow-slate-200/40 rounded-[32px] overflow-hidden"
      >
        {loading ? (
          <div className="p-8 space-y-4">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ) : (
          <SmartTable
            rows={filteredRows}
            rowKey={(r) => r.id}
            emptyMessage="Маълумот ёфт нашуд"
            columns={[
              { 
                key: "name", 
                header: "Гурӯҳ", 
                render: (r) => (
                  <div className="flex items-center gap-4 py-1">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner">
                      <Users className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-black text-slate-800 text-sm tracking-tight">{r.name}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{r.course}-ум курс</span>
                    </div>
                  </div>
                ) 
              },
              { 
                key: "students", 
                header: "Донишҷӯён", 
                width: "140px",
                render: (r) => (
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-slate-700">{r.totalStudents}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Шумораи умумӣ</span>
                  </div>
                ) 
              },
              { 
                key: "gpa", 
                header: "GPA", 
                width: "120px",
                numeric: true,
                render: (r) => (
                  <span className={cn(
                    "font-black text-base tabular-nums transition-colors",
                    r.avgGpa == null ? "text-slate-300" :
                    r.avgGpa >= 75 ? "text-emerald-600" : 
                    r.avgGpa >= 50 ? "text-indigo-600" : "text-rose-600"
                  )}>
                    {r.avgGpa?.toFixed(2) || "—"}
                  </span>
                ) 
              },
              { 
                key: "pass", 
                header: "Сифати таълим", 
                render: (r) => (
                  <div className="flex items-center gap-4 py-2">
                    <div className="flex-1 min-w-[120px]">
                      <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-1.5">
                        <span className="text-slate-600">{r.passRate?.toFixed(0) || 0}%</span>
                        <span className="text-slate-400">{r.withGrades} баҳо</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${r.passRate || 0}%` }}
                          className={cn(
                            "h-full rounded-full transition-all duration-1000",
                            (r.passRate || 0) >= 80 ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" :
                            (r.passRate || 0) >= 50 ? "bg-indigo-500 shadow-[0_0_8px_rgba(79,70,229,0.4)]" : "bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]"
                          )}
                        />
                      </div>
                    </div>
                  </div>
                ) 
              },
              {
                key: "risk",
                header: "Ҳолат",
                width: "140px",
                render: (r) => (
                  <div className="flex justify-end">
                     <SmartBadge 
                      variant={r.atRiskCount > 0 ? "danger" : r.avgGpa != null ? "success" : "secondary"} 
                      className="rounded-lg px-3 py-1 font-black text-[10px] tracking-widest uppercase"
                    >
                      {r.atRiskCount > 0 ? `${r.atRiskCount} ХАТАР` : r.avgGpa != null ? "МӮЪТАДИЛ" : "БЕ БАҲО"}
                    </SmartBadge>
                  </div>
                )
              },
              {
                key: "actions",
                header: "",
                width: "60px",
                render: (r) => (
                  <Button variant="ghost" size="icon" className="h-10 w-10 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                )
              }
            ]}
          />
        )}
      </SmartCard>
    </div>
  );
}
