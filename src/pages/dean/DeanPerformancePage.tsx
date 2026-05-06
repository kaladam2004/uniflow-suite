import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  withGrades: number;
  avgGpa: number | null;
  passRate: number | null;
}

export default function DeanPerformancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      try {
        setLoading(true);
        const { data: groups } = await supabase
          .from("groups")
          .select("id, name, course")
          .eq("faculty_id", facultyId)
          .is("deleted_at", null)
          .order("course")
          .order("name");

        const enriched: Row[] = await Promise.all(
          (groups ?? []).map(async (g) => {
            const { data: students } = await supabase
              .from("students")
              .select("id")
              .eq("group_id", g.id);
            const sids = (students ?? []).map((s) => s.id);
            if (sids.length === 0) {
              return { id: g.id, name: g.name, course: g.course, totalStudents: 0, withGrades: 0, avgGpa: null, passRate: null };
            }
            const { data: results } = await supabase
              .from("final_results")
              .select("final_score")
              .in("student_id", sids);
            const valid = (results ?? []).filter((r) => r.final_score != null);
            let avgGpa: number | null = null;
            let passRate: number | null = null;
            if (valid.length > 0) {
              avgGpa = valid.reduce((a, r) => a + Number(r.final_score), 0) / valid.length;
              const passed = valid.filter((r) => Number(r.final_score) >= 50).length;
              passRate = (passed / valid.length) * 100;
            }
            return {
              id: g.id,
              name: g.name,
              course: g.course,
              totalStudents: sids.length,
              withGrades: valid.length,
              avgGpa,
              passRate,
            };
          })
        );
        setRows(enriched);
      } catch (error: any) {
        console.error("DeanPerformance error:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Натиҷаҳои таҳсил аз рӯи гурӯҳҳо" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Маълумот нест"}
        columns={[
          { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.name}</span> },
          { key: "course", header: "Курс", render: (r) => `${r.course}`, numeric: true, width: "70px" },
          { key: "stu", header: "Дон.", render: (r) => r.totalStudents, numeric: true, width: "70px" },
          { key: "wg", header: "Бо баҳо", render: (r) => r.withGrades, numeric: true, width: "90px" },
          {
            key: "gpa",
            header: "GPA",
            numeric: true,
            width: "90px",
            render: (r) =>
              r.avgGpa == null ? (
                <SmartBadge variant="neutral">—</SmartBadge>
              ) : (
                <SmartBadge variant={r.avgGpa >= 76 ? "success" : r.avgGpa >= 70 ? "info" : r.avgGpa >= 50 ? "warn" : "danger"}>
                  {r.avgGpa.toFixed(1)}
                </SmartBadge>
              ),
          },
          {
            key: "pass",
            header: "Сатҳи муваффақият",
            numeric: true,
            width: "150px",
            render: (r) =>
              r.passRate == null ? (
                <SmartBadge variant="neutral">—</SmartBadge>
              ) : (
                <SmartBadge variant={r.passRate >= 90 ? "success" : r.passRate >= 70 ? "info" : "warn"}>
                  {r.passRate.toFixed(0)}%
                </SmartBadge>
              ),
          },
        ]}
      />
    </SmartCard>
  );
}
