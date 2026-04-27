import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { ChevronRight } from "lucide-react";

interface Row {
  id: string;
  code: string;
  name: string;
  description: string | null;
  studentCount: number;
  teacherCount: number;
}

export default function DeanDepartmentsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data: deps } = await supabase
        .from("departments")
        .select("id, code, name_tg, description")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("code");

      const enriched: Row[] = await Promise.all(
        (deps ?? []).map(async (d) => {
          const [{ count: sc }, { count: tc }] = await Promise.all([
            supabase.from("students").select("*", { count: "exact", head: true }).eq("department_id", d.id),
            supabase.from("teacher_profiles").select("*", { count: "exact", head: true }).eq("department_id", d.id),
          ]);
          return {
            id: d.id,
            code: d.code,
            name: d.name_tg,
            description: d.description,
            studentCount: sc ?? 0,
            teacherCount: tc ?? 0,
          };
        })
      );

      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Кафедраҳои факултет" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Кафедраҳо нестанд"}
        columns={[
          { key: "code", header: "Рамз", render: (r) => <span className="font-mono text-xs">{r.code}</span>, width: "90px" },
          { key: "name", header: "Номи кафедра", render: (r) => <span className="font-medium">{r.name}</span> },
          { key: "desc", header: "Тавсиф", render: (r) => <span className="text-[hsl(var(--sm-text-muted))] text-xs">{r.description ?? "—"}</span> },
          { key: "stu", header: "Донишҷӯён", render: (r) => <SmartBadge variant="info">{r.studentCount}</SmartBadge>, numeric: true, width: "100px" },
          { key: "tea", header: "Омӯзгорон", render: (r) => <SmartBadge variant="success">{r.teacherCount}</SmartBadge>, numeric: true, width: "100px" },
          {
            key: "actions",
            header: "",
            width: "60px",
            render: (r) => (
              <Link to={`/admin/departments?faculty=${facultyId}#${r.id}`} className="text-[hsl(var(--sm-blue))] inline-flex items-center text-xs">
                <ChevronRight className="h-4 w-4" />
              </Link>
            ),
          },
        ]}
      />
    </SmartCard>
  );
}
