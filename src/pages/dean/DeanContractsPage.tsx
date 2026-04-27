import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  studentName: string;
  groupName: string;
  amount: number;
  paid: number;
  balance: number;
  status: string;
}

const STATUS_VARIANT: Record<string, "success" | "info" | "warn" | "danger" | "neutral"> = {
  active: "success",
  verified: "info",
  submitted: "warn",
  rejected: "danger",
  draft: "neutral",
  cancelled: "neutral",
};

export default function DeanContractsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("student_contracts")
        .select("id, amount, paid_amount, balance_amount, status, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("student.faculty_id", facultyId)
        .order("status")
        .limit(300);

      setRows(
        (data ?? []).map((c: any) => ({
          id: c.id,
          studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
          groupName: c.student?.group?.name ?? "—",
          amount: Number(c.amount) || 0,
          paid: Number(c.paid_amount) || 0,
          balance: Number(c.balance_amount) || 0,
          status: c.status,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Шартномаҳои факултет (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Шартнома нест"}
        columns={[
          { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName, width: "100px" },
          { key: "amt", header: "Маблағ", render: (r) => r.amount.toLocaleString(), numeric: true, width: "120px" },
          { key: "paid", header: "Пардохт", render: (r) => r.paid.toLocaleString(), numeric: true, width: "120px" },
          {
            key: "bal",
            header: "Бақия",
            render: (r) => <span className={r.balance > 0 ? "text-[hsl(var(--sm-rose))] font-medium" : ""}>{r.balance.toLocaleString()}</span>,
            numeric: true,
            width: "120px",
          },
          {
            key: "status",
            header: "Ҳолат",
            width: "110px",
            render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{r.status}</SmartBadge>,
          },
        ]}
      />
    </SmartCard>
  );
}
