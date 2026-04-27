import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  examDate: string;
  subject: string;
  group: string;
  examiner: string;
  session: string;
  status: string;
}

export default function DeanExamsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("exams")
        .select("id, exam_date, session, status, subject:subjects(name_tg), group:groups!inner(name, faculty_id), examiner:profiles!exams_examiner_id_fkey(first_name, last_name)")
        .eq("group.faculty_id", facultyId)
        .order("exam_date", { ascending: false })
        .limit(100);

      setRows(
        (data ?? []).map((e: any) => ({
          id: e.id,
          examDate: new Date(e.exam_date).toLocaleString("tg-TJ"),
          subject: e.subject?.name_tg ?? "—",
          group: e.group?.name ?? "—",
          examiner: [e.examiner?.last_name, e.examiner?.first_name].filter(Boolean).join(" ") || "—",
          session: e.session,
          status: e.status,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Имтиҳоноти факултет (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Имтиҳон нест"}
        columns={[
          { key: "date", header: "Сана", render: (r) => <span className="font-mono text-xs">{r.examDate}</span>, width: "180px" },
          { key: "sub", header: "Фан", render: (r) => <span className="font-medium">{r.subject}</span> },
          { key: "grp", header: "Гурӯҳ", render: (r) => r.group, width: "100px" },
          { key: "ex", header: "Имтиҳонгиранда", render: (r) => r.examiner },
          {
            key: "ses",
            header: "Намуд",
            width: "100px",
            render: (r) => <SmartBadge variant={r.session === "regular" ? "info" : r.session === "retake" ? "warn" : "violet"}>{r.session}</SmartBadge>,
          },
          {
            key: "status",
            header: "Ҳолат",
            width: "110px",
            render: (r) => <SmartBadge variant={r.status === "completed" ? "success" : r.status === "scheduled" ? "info" : "neutral"}>{r.status}</SmartBadge>,
          },
        ]}
      />
    </SmartCard>
  );
}
