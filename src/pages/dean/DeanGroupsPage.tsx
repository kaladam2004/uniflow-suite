import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  name: string;
  course: number;
  studentCount: number;
  curatorName: string | null;
  avgGpa: number | null;
}

export default function DeanGroupsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data: groups } = await supabase
        .from("groups")
        .select("id, name, course, curator_id")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      const enriched: Row[] = await Promise.all(
        (groups ?? []).map(async (g) => {
          const [{ data: students }, { data: curator }] = await Promise.all([
            supabase.from("students").select("id").eq("group_id", g.id),
            g.curator_id
              ? supabase.from("profiles").select("first_name, last_name").eq("id", g.curator_id).maybeSingle()
              : Promise.resolve({ data: null } as const),
          ]);
          const sids = (students ?? []).map((s) => s.id);
          let avgGpa: number | null = null;
          if (sids.length > 0) {
            const { data: results } = await supabase
              .from("final_results")
              .select("numeric_grade")
              .in("student_id", sids);
            const valid = (results ?? []).filter((r) => r.numeric_grade != null);
            if (valid.length > 0) {
              avgGpa = valid.reduce((a, r) => a + Number(r.numeric_grade), 0) / valid.length;
            }
          }
          return {
            id: g.id,
            name: g.name,
            course: g.course,
            studentCount: sids.length,
            curatorName: curator
              ? [curator.first_name, curator.last_name].filter(Boolean).join(" ") || null
              : null,
            avgGpa,
          };
        })
      );
      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Гурӯҳҳои факултет" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Гурӯҳҳо нестанд"}
        columns={[
          { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.name}</span> },
          { key: "course", header: "Курс", render: (r) => `${r.course}`, width: "70px", numeric: true },
          { key: "stu", header: "Донишҷӯён", render: (r) => <SmartBadge variant="info">{r.studentCount}</SmartBadge>, numeric: true, width: "100px" },
          { key: "cur", header: "Кафедрадор", render: (r) => r.curatorName ?? <span className="text-[hsl(var(--sm-text-muted))]">—</span> },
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
        ]}
      />
    </SmartCard>
  );
}
