import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, Legend } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface GroupRow {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  withGrades: number;
  avgGpa: number | null;
  passRate: number | null;
}

interface SemesterTrend {
  semester: string;
  avg: number;
}

export default function ViceDeanPerformancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<GroupRow[]>([]);
  const [trend, setTrend] = useState<SemesterTrend[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; label: string }[]>([]);
  const [semesterId, setSemesterId] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: sems } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("created_at", { ascending: false })
        .limit(8);
      setSemesters(((sems ?? []) as any[]).map((s) => ({
        id: s.id,
        label: `${s.academic_year?.name ?? ""} • ${s.type}`,
      })));
    })();
  }, []);

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      const { data: groups } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      const enriched: GroupRow[] = await Promise.all(
        (groups ?? []).map(async (g) => {
          const { data: students } = await supabase.from("students").select("id").eq("group_id", g.id);
          const sids = (students ?? []).map((s) => s.id);
          if (sids.length === 0) {
            return { id: g.id, name: g.name, course: g.course, totalStudents: 0, withGrades: 0, avgGpa: null, passRate: null };
          }
          let q = supabase.from("final_results").select("numeric_grade, semester_id").in("student_id", sids);
          if (semesterId !== "all") q = q.eq("semester_id", semesterId);
          const { data: results } = await q;
          const valid = (results ?? []).filter((r) => r.numeric_grade != null);
          let avgGpa: number | null = null;
          let passRate: number | null = null;
          if (valid.length > 0) {
            avgGpa = valid.reduce((a, r) => a + Number(r.numeric_grade), 0) / valid.length;
            const passed = valid.filter((r) => Number(r.numeric_grade) >= 50).length;
            passRate = (passed / valid.length) * 100;
          }
          return { id: g.id, name: g.name, course: g.course, totalStudents: sids.length, withGrades: valid.length, avgGpa, passRate };
        })
      );
      setRows(enriched);

      // Trend per semester (faculty-wide)
      const { data: allResults } = await supabase
        .from("final_results")
        .select("numeric_grade, semester:semesters(id, type, academic_year:academic_years(name)), student:students!inner(faculty_id)")
        .eq("student.faculty_id", facultyId);

      const grouped = new Map<string, { sum: number; n: number; label: string }>();
      ((allResults ?? []) as any[]).forEach((r) => {
        if (r.numeric_grade == null || !r.semester) return;
        const key = r.semester.id;
        const label = `${r.semester.academic_year?.name ?? ""} ${r.semester.type}`;
        const cur = grouped.get(key) ?? { sum: 0, n: 0, label };
        cur.sum += Number(r.numeric_grade);
        cur.n += 1;
        grouped.set(key, cur);
      });
      setTrend(Array.from(grouped.values()).map((v) => ({ semester: v.label, avg: +(v.sum / v.n).toFixed(2) })));

      setLoading(false);
    })();
  }, [facultyId, semesterId]);

  const chartData = rows
    .filter((r) => r.avgGpa != null)
    .map((r) => ({ name: r.name, gpa: +(r.avgGpa as number).toFixed(2), pass: r.passRate ? +r.passRate.toFixed(1) : 0 }));

  if (!facultyId) {
    return <SmartCard title="Самаранокӣ" number="01">
      <p className="text-sm text-[hsl(var(--sm-text-muted))]">Шумо ба ягон факултет таъин нашудаед.</p>
    </SmartCard>;
  }

  return (
    <div className="space-y-4">
      <SmartCard
        title="Самаранокии гурӯҳҳо"
        number="01"
        action={
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="h-8 w-56 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳамаи семестрҳо</SelectItem>
              {semesters.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      >
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : chartData.length === 0 ? (
          <p className="text-sm text-[hsl(var(--sm-text-muted))] py-8 text-center">Ҳанӯз баҳои ниҳоӣ нест</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="gpa" name="GPA" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SmartCard>

      <SmartCard title="Тренди семестрӣ (факултет)" number="02">
        {loading ? (
          <Skeleton className="h-56 w-full" />
        ) : trend.length === 0 ? (
          <p className="text-sm text-[hsl(var(--sm-text-muted))] py-8 text-center">Маълумот барои тренд нест</p>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="semester" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="avg" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </SmartCard>

      <SmartCard title="Ҷадвали гурӯҳҳо" number="03">
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <SmartTable
            rows={rows}
            rowKey={(r) => r.id}
            emptyMessage="Маълумот нест"
            columns={[
              { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.name}</span> },
              { key: "course", header: "Курс", render: (r) => `${r.course}`, numeric: true, width: "70px" },
              { key: "stu", header: "Дон.", render: (r) => r.totalStudents, numeric: true, width: "70px" },
              { key: "wg", header: "Бо баҳо", render: (r) => r.withGrades, numeric: true, width: "90px" },
              {
                key: "gpa", header: "GPA", numeric: true, width: "90px",
                render: (r) => r.avgGpa == null
                  ? <SmartBadge variant="neutral">—</SmartBadge>
                  : <SmartBadge variant={r.avgGpa >= 76 ? "success" : r.avgGpa >= 70 ? "info" : r.avgGpa >= 50 ? "warn" : "danger"}>{r.avgGpa.toFixed(1)}</SmartBadge>,
              },
              {
                key: "pass", header: "Сатҳи муваффақият", numeric: true, width: "150px",
                render: (r) => r.passRate == null
                  ? <SmartBadge variant="neutral">—</SmartBadge>
                  : <SmartBadge variant={r.passRate >= 90 ? "success" : r.passRate >= 70 ? "info" : "warn"}>{r.passRate.toFixed(0)}%</SmartBadge>,
              },
            ]}
          />
        )}
      </SmartCard>
    </div>
  );
}
