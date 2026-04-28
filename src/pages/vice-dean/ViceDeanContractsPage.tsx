import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { toast } from "sonner";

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
  verified: "success",
  paid: "success",
  submitted: "warn",
  rejected: "danger",
  pending: "info",
  not_submitted: "neutral",
};

export default function ViceDeanContractsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [changing, setChanging] = useState<string | null>(null);

  const changeStatus = async (id: string, status: string) => {
    setChanging(id);
    const { error } = await supabase.from("student_contracts").update({ status: status as any }).eq("id", id);
    setChanging(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Ҳолат иваз шуд");
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      let query = supabase
        .from("student_contracts")
        .select("id, amount, paid_amount, balance_amount, status, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("student.faculty_id", facultyId);
      if (filter !== "all") {
        query = query.eq("status", filter as any);
      }
      const { data } = await query.limit(500);

      setRows(
        ((data as any[]) ?? []).map((c) => ({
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
  }, [facultyId, filter]);

  return (
    <SmartCard
      title={`Шартномаҳо (${rows.length})`}
      number="01"
      action={
        <select
          className="text-xs border border-[hsl(var(--sm-border))] rounded px-2 py-1 bg-white"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Ҳама</option>
          <option value="submitted">Интизорӣ</option>
          <option value="verified">Тасдиқшуда</option>
          <option value="rejected">Раднашуда</option>
          <option value="paid">Пардохтшуда</option>
          <option value="not_submitted">Пешниҳод нашуда</option>
        </select>
      }
    >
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
            width: "120px",
            render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{r.status}</SmartBadge>,
          },
          {
            key: "action",
            header: "Амал",
            width: "180px",
            render: (r) => r.status === "submitted" ? (
              <div className="flex gap-1">
                <button
                  disabled={changing === r.id}
                  onClick={() => changeStatus(r.id, "verified")}
                  className="px-2 py-0.5 text-xs rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                >Тасдиқ</button>
                <button
                  disabled={changing === r.id}
                  onClick={() => changeStatus(r.id, "rejected")}
                  className="px-2 py-0.5 text-xs rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                >Рад</button>
              </div>
            ) : null,
          },
        ]}
      />
    </SmartCard>
  );
}
