import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row { id: string; name: string; course: number; students: number; }

export default function ViceDeanGroupsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data: groups } = await supabase
        .from("groups").select("id, name, course")
        .eq("faculty_id", facultyId).is("deleted_at", null)
        .order("course").order("name");
      const enriched: Row[] = await Promise.all(((groups as any[]) ?? []).map(async (g) => {
        const { count } = await supabase.from("students").select("*", { count: "exact", head: true }).eq("group_id", g.id);
        return { id: g.id, name: g.name, course: g.course, students: count ?? 0 };
      }));
      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Гурӯҳҳо (${rows.length})`} number="01">
      <SmartTable
        rows={rows} rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Гурӯҳ нест"}
        columns={[
          { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.name}</span> },
          { key: "course", header: "Курс", render: (r) => r.course, numeric: true, width: "70px" },
          { key: "stu", header: "Донишҷӯён", render: (r) => <SmartBadge variant="info">{r.students}</SmartBadge>, numeric: true, width: "110px" },
        ]}
      />
    </SmartCard>
  );
}
