import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { TrendingUp, AlertTriangle, Award, GraduationCap, Search, Activity, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface FacultyPerf {
  id: string;
  name: string;
  total: number;
  avgGpa: number | null;
  passRate: number | null;
  atRisk: number;
}

export default function RectorPerformancePage() {
  const [search, setSearch] = useState("");

  const { data: faculties = [], isLoading } = useQuery({
    queryKey: ["rector-perf-faculties"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faculties")
        .select("id, name_tg")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return (data ?? []) as { id: string; name_tg: string }[];
    },
  });

  const { data: allStudents = [] } = useQuery({
    queryKey: ["rector-perf-students"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, faculty_id")
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { id: string; faculty_id: string }[];
    },
  });

  const { data: allGrades = [] } = useQuery({
    queryKey: ["rector-perf-grades"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, final_score, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { student_id: string; final_score: number | null; is_passed: boolean }[];
    },
  });

  const { data: allRisks = [] } = useQuery({
    queryKey: ["rector-perf-risks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select("student_id, students!inner(faculty_id)")
        .eq("is_resolved", false);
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
      const avgGpa =
        valid.length > 0
          ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2)
          : null;
      const passRate =
        grades.length > 0
          ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100)
          : null;
      const atRisk = riskMap.get(f.id) || 0;
      return { id: f.id, name: f.name_tg, total: studentIds.length, avgGpa, passRate, atRisk };
    });
  }, [faculties, allStudents, allGrades, allRisks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q));
  }, [rows, search]);

  const overallGpa = useMemo(() => {
    const v = rows.filter((r) => r.avgGpa != null);
    return v.length > 0 ? +(v.reduce((a, r) => a + (r.avgGpa ?? 0), 0) / v.length).toFixed(2) : 0;
  }, [rows]);

  const overallPass = useMemo(() => {
    const v = rows.filter((r) => r.passRate != null);
    return v.length > 0
      ? Math.round(v.reduce((a, r) => a + (r.passRate ?? 0), 0) / v.length)
      : 0;
  }, [rows]);

  const totalAtRisk    = rows.reduce((a, r) => a + r.atRisk, 0);
  const totalStudents  = rows.reduce((a, r) => a + r.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
            <Activity className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-800">Натиҷаҳои таҳсил</h2>
            <p className="text-sm font-medium text-slate-500 italic">Аналитикаи академии тамоми факултетҳо</p>
          </div>
        </div>
        <div className="relative max-w-sm w-full">
          <Search className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            className="h-12 pl-11 rounded-2xl border-slate-200 bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            placeholder="Ҷустуҷӯ бо номи факултет..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <SmartStatCard label="GPA-и умумӣ"          value={overallGpa || "—"} icon={Award}         tone="indigo" />
        <SmartStatCard label="Муваффақият"          value={`${overallPass}%`} icon={TrendingUp}    tone="emerald" />
        <SmartStatCard label="Хатарҳои фаъол"       value={totalAtRisk}       icon={AlertTriangle} tone="rose" />
        <SmartStatCard label="Донишҷӯён"            value={totalStudents}     icon={GraduationCap} tone="blue"   />
      </section>

      <SmartCard 
        title="Мониторинги сифати таълим дар факултетҳо" 
        flush 
        className="border-none shadow-2xl shadow-slate-200/40 rounded-[32px] overflow-hidden"
      >
        <SmartTable
          columns={[
            { key: "n",     header: "№",           width: "60px",  render: (_: any, i: number) => <span className="text-slate-400 font-mono text-[11px]">{i + 1}</span> },
            { key: "name",  header: "Факултет",                    render: (r: FacultyPerf) => <span className="font-bold text-slate-800">{r.name}</span> },
            { key: "total", header: "Донишҷӯ",     numeric: true,  render: (r: FacultyPerf) => <span className="font-semibold text-slate-600">{r.total}</span> },
            { key: "gpa",   header: "GPA",         numeric: true,  render: (r: FacultyPerf) => <span className="font-black text-indigo-600">{r.avgGpa ?? "—"}</span> },
            {
              key: "pass", header: "Сифати таълим",
              render: (r: FacultyPerf) =>
                r.passRate == null ? (
                  <span className="text-slate-300">—</span>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={cn("h-full rounded-full transition-all duration-1000", r.passRate >= 75 ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" : r.passRate >= 50 ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]" : "bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]")}
                        style={{ width: `${r.passRate}%` }}
                      />
                    </div>
                    <span className={cn("text-[11px] font-black min-w-[32px]", r.passRate >= 75 ? "text-emerald-600" : r.passRate >= 50 ? "text-amber-600" : "text-rose-600")}>
                      {r.passRate}%
                    </span>
                  </div>
                ),
            },
            {
              key: "risk", header: "Ҳолат", numeric: true,
              render: (r: FacultyPerf) => (
                <div className="flex justify-end">
                  <SmartBadge 
                    variant={r.atRisk > 0 ? "danger" : "success"} 
                    className="rounded-lg px-3 py-1 font-black text-[10px] tracking-widest uppercase"
                  >
                    {r.atRisk > 0 ? `${r.atRisk} ХАТАР` : "STABLE"}
                  </SmartBadge>
                </div>
              ),
            },
          ]}
          rows={filtered}
          rowKey={(r: FacultyPerf) => r.id}
          emptyMessage={isLoading ? "Бор шуда истодааст..." : "Маълумот нест"}
        />
      </SmartCard>
    </div>
  );
}
