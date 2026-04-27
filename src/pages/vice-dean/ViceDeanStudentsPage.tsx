import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row { id: string; fullName: string; groupName: string | null; course: number | null; status: string | null; }

export default function ViceDeanStudentsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("students")
        .select("id, course, status, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name)")
        .eq("faculty_id", facultyId).order("course").limit(300);
      setRows(((data as any[]) ?? []).map((s) => ({
        id: s.id,
        fullName: [s.profile?.last_name, s.profile?.first_name].filter(Boolean).join(" ") || "—",
        groupName: s.group?.name ?? null, course: s.course, status: s.status,
      })));
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Донишҷӯёни факултет (${rows.length})`} number="01">
      <SmartTable rows={rows} rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Донишҷӯ нест"}
        columns={[
          { key: "name", header: "Ному насаб", render: (r) => <span className="font-medium">{r.fullName}</span> },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName ?? "—", width: "120px" },
          { key: "course", header: "Курс", render: (r) => r.course ?? "—", numeric: true, width: "70px" },
          { key: "status", header: "Ҳолат", width: "110px",
            render: (r) => <SmartBadge variant={r.status === "active" ? "success" : r.status === "expelled" ? "danger" : r.status === "academic_leave" ? "warn" : "neutral"}>{r.status ?? "—"}</SmartBadge> },
        ]} />
    </SmartCard>
  );
}
