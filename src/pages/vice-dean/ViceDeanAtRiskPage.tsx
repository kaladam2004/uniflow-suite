import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  studentName: string;
  groupName: string;
  alertType: string;
  severity: string;
  description: string | null;
  createdAt: string;
}

export default function ViceDeanAtRiskPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("risk_alerts")
        .select("id, alert_type, severity, description, created_at, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("student.faculty_id", facultyId)
        .eq("is_resolved", false)
        .order("created_at", { ascending: false })
        .limit(200);

      setRows(
        ((data as any[]) ?? []).map((r) => ({
          id: r.id,
          studentName: [r.student?.profile?.last_name, r.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
          groupName: r.student?.group?.name ?? "—",
          alertType: r.alert_type,
          severity: r.severity,
          description: r.description,
          createdAt: r.created_at,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Донишҷӯёни хатарнок (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Хатар нест"}
        columns={[
          { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName, width: "100px" },
          { key: "type", header: "Намуди хатар", render: (r) => <SmartBadge variant="violet">{r.alertType}</SmartBadge>, width: "150px" },
          {
            key: "sev",
            header: "Дараҷа",
            width: "100px",
            render: (r) => (
              <SmartBadge variant={r.severity === "critical" ? "danger" : r.severity === "high" ? "warn" : "info"}>{r.severity}</SmartBadge>
            ),
          },
          { key: "desc", header: "Тавсиф", render: (r) => <span className="text-xs text-[hsl(var(--sm-text-muted))] line-clamp-1">{r.description ?? "—"}</span> },
          {
            key: "date",
            header: "Сана",
            width: "120px",
            render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleDateString("tg-TJ")}</span>,
          },
        ]}
      />
    </SmartCard>
  );
}
