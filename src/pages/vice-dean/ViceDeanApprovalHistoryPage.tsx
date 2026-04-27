import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  resolvedAt: string | null;
  studentName: string;
  alertType: string;
  severity: string;
  resolutionNotes: string | null;
}

export default function ViceDeanApprovalHistoryPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("student_contracts")
        .select("id, status, updated_at, contract_number, amount, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name))")
        .eq("student.faculty_id", facultyId)
        .in("status", ["verified", "rejected"])
        .order("updated_at", { ascending: false })
        .limit(200);

      setRows(
        ((data as any[]) ?? []).map((c) => ({
          id: c.id,
          resolvedAt: c.updated_at,
          studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
          alertType: c.contract_number ?? "—",
          severity: c.status,
          resolutionNotes: `${Number(c.amount).toLocaleString()} TJS`,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Таърихи қарорҳои тасдиқҳо (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Сабт нест"}
        columns={[
          {
            key: "date",
            header: "Сана",
            width: "150px",
            render: (r) => <span className="text-xs">{r.resolvedAt ? new Date(r.resolvedAt).toLocaleString("tg-TJ") : "—"}</span>,
          },
          { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
          { key: "num", header: "№ шартнома", render: (r) => <span className="font-mono text-xs">{r.alertType}</span>, width: "120px" },
          { key: "amt", header: "Маблағ", render: (r) => r.resolutionNotes, width: "150px" },
          {
            key: "status",
            header: "Қарор",
            width: "110px",
            render: (r) => <SmartBadge variant={r.severity === "verified" ? "success" : "danger"}>{r.severity}</SmartBadge>,
          },
        ]}
      />
    </SmartCard>
  );
}
