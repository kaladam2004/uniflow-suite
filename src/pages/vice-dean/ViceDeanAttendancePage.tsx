import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  groupId: string;
  groupName: string;
  course: number;
  totalMarks: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  rate: number | null;
}

export default function ViceDeanAttendancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data: groups } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      const enriched: Row[] = await Promise.all(
        ((groups as any[]) ?? []).map(async (g) => {
          const { data: students } = await supabase.from("students").select("id").eq("group_id", g.id);
          const sids = ((students as any[]) ?? []).map((s) => s.id);
          if (sids.length === 0) {
            return { groupId: g.id, groupName: g.name, course: g.course, totalMarks: 0, presentCount: 0, absentCount: 0, lateCount: 0, rate: null };
          }
          const { data: marks } = await supabase
            .from("attendance")
            .select("status")
            .in("student_id", sids);
          const ms = (marks as any[]) ?? [];
          const present = ms.filter((m) => m.status === "present").length;
          const absent = ms.filter((m) => m.status === "absent").length;
          const late = ms.filter((m) => m.status === "late").length;
          return {
            groupId: g.id,
            groupName: g.name,
            course: g.course,
            totalMarks: ms.length,
            presentCount: present,
            absentCount: absent,
            lateCount: late,
            rate: ms.length > 0 ? (present / ms.length) * 100 : null,
          };
        })
      );

      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Иштирок аз рӯи гурӯҳҳо" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.groupId}
        emptyMessage={loading ? "Боргузорӣ…" : "Маълумот нест"}
        columns={[
          { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.groupName}</span> },
          { key: "course", header: "Курс", render: (r) => r.course, numeric: true, width: "70px" },
          { key: "tot", header: "Қайдҳо", render: (r) => r.totalMarks, numeric: true, width: "90px" },
          { key: "pre", header: "Иштирок", render: (r) => <SmartBadge variant="success">{r.presentCount}</SmartBadge>, numeric: true, width: "90px" },
          { key: "abs", header: "Ғоиб", render: (r) => <SmartBadge variant="danger">{r.absentCount}</SmartBadge>, numeric: true, width: "80px" },
          { key: "late", header: "Дер", render: (r) => <SmartBadge variant="warn">{r.lateCount}</SmartBadge>, numeric: true, width: "80px" },
          {
            key: "rate",
            header: "Сатҳ",
            numeric: true,
            width: "100px",
            render: (r) =>
              r.rate == null ? (
                <SmartBadge variant="neutral">—</SmartBadge>
              ) : (
                <SmartBadge variant={r.rate >= 90 ? "success" : r.rate >= 75 ? "info" : r.rate >= 60 ? "warn" : "danger"}>
                  {r.rate.toFixed(0)}%
                </SmartBadge>
              ),
          },
        ]}
      />
    </SmartCard>
  );
}
