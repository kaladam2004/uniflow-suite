import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { TrendingUp, AlertTriangle, Award, GraduationCap, Search } from "lucide-react";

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
        .select("student_id, numeric_grade, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { student_id: string; numeric_grade: number | null; is_passed: boolean }[];
    },
  });

  const { data: allRisks = [] } = useQuery({
    queryKey: ["rector-perf-risks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select("student_id")
        .eq("is_resolved", false);
      if (error) throw error;
      return (data ?? []) as { student_id: string }[];
    },
  });

  const rows: FacultyPerf[] = useMemo(() => {
    const riskSet = new Set(allRisks.map((r) => r.student_id));
    const gradeMap = new Map<string, { numeric_grade: number | null; is_passed: boolean }[]>();
    for (const g of allGrades) {
      const arr = gradeMap.get(g.student_id) ?? [];
      arr.push(g);
      gradeMap.set(g.student_id, arr);
    }
    return faculties.map((f) => {
      const studentIds = allStudents.filter((s) => s.faculty_id === f.id).map((s) => s.id);
      const grades = studentIds.flatMap((sid) => gradeMap.get(sid) ?? []);
      const valid = grades.filter((g) => g.numeric_grade != null);
      const avgGpa =
        valid.length > 0
          ? +(valid.reduce((a, g) => a + Number(g.numeric_grade), 0) / valid.length).toFixed(2)
          : null;
      const passRate =
        grades.length > 0
          ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100)
          : null;
      const atRisk = studentIds.filter((sid) => riskSet.has(sid)).length;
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
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <TrendingUp className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Натиҷаҳои таҳсил</h2>
          <p className="text-sm text-muted-foreground">Аналитикаи академии тамоми факултетҳо</p>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="GPA-и умумӣ"          value={overallGpa || "—"} icon={Award}         tone="green"  />
        <SmartStatCard label="Дараҷаи муваффақият"  value={`${overallPass}%`} icon={TrendingUp}    tone="cyan"   />
        <SmartStatCard label="Хатарҳои фаъол"       value={totalAtRisk}       icon={AlertTriangle} tone="orange" />
        <SmartStatCard label="Донишҷӯён"            value={totalStudents}     icon={GraduationCap} tone="blue"   />
      </section>

      <SmartCard number={1} title="Натиҷаҳои факултетҳо" flush>
        <div className="mb-3 px-1">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              placeholder="Ҷустуҷӯ бо номи факултет..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <SmartTable
          columns={[
            { key: "n",     header: "№",           width: "40px",  render: (_: any, i: number) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
            { key: "name",  header: "Факултет",                    render: (r: FacultyPerf) => <span className="font-medium">{r.name}</span> },
            { key: "total", header: "Донишҷӯ",     numeric: true,  render: (r: FacultyPerf) => r.total },
            { key: "gpa",   header: "GPA",         numeric: true,  render: (r: FacultyPerf) => r.avgGpa ?? "—" },
            {
              key: "pass", header: "Муваффақият",
              render: (r: FacultyPerf) =>
                r.passRate == null ? (
                  <span className="text-[hsl(var(--sm-text-muted))]">—</span>
                ) : (
                  <SmartBadge variant={r.passRate >= 75 ? "success" : r.passRate >= 50 ? "warn" : "danger"}>
                    {r.passRate}%
                  </SmartBadge>
                ),
            },
            {
              key: "risk", header: "Дар хатар", numeric: true,
              render: (r: FacultyPerf) =>
                r.atRisk > 0 ? (
                  <SmartBadge variant="danger">{r.atRisk}</SmartBadge>
                ) : (
                  <SmartBadge variant="success">0</SmartBadge>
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
