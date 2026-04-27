import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

interface Row {
  id: string;
  studentName: string;
  groupName: string;
  amount: number;
  paidAmount: number;
  status: string;
  submittedAt: string | null;
}

export default function DeanApprovalsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!facultyId) return;
    setLoading(true);
    const { data } = await supabase
      .from("student_contracts")
      .select("id, amount, paid_amount, status, submitted_at, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
      .eq("student.faculty_id", facultyId)
      .eq("status", "submitted")
      .order("submitted_at", { ascending: false });

    setRows(
      (data ?? []).map((c: any) => ({
        id: c.id,
        studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
        groupName: c.student?.group?.name ?? "—",
        amount: Number(c.amount) || 0,
        paidAmount: Number(c.paid_amount) || 0,
        status: c.status,
        submittedAt: c.submitted_at,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [facultyId]);

  const decide = async (id: string, status: "verified" | "rejected") => {
    const { error } = await supabase
      .from("student_contracts")
      .update({ status, verified_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(status === "verified" ? "Тасдиқ шуд" : "Рад карда шуд");
    await load();
  };

  return (
    <SmartCard title={`Тасдиқҳои интизорӣ (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Тасдиқи интизорӣ нест"}
        columns={[
          { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName, width: "100px" },
          { key: "amt", header: "Маблағ (TJS)", render: (r) => r.amount.toLocaleString(), numeric: true, width: "120px" },
          { key: "paid", header: "Пардохт", render: (r) => r.paidAmount.toLocaleString(), numeric: true, width: "120px" },
          {
            key: "submitted",
            header: "Сана",
            width: "150px",
            render: (r) => <span className="text-xs">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
          },
          {
            key: "actions",
            header: "Амалҳо",
            width: "180px",
            render: (r) => (
              <div className="flex gap-1 justify-end">
                <Button size="sm" variant="default" className="h-7 px-2" onClick={() => decide(r.id, "verified")}>
                  <Check className="h-3 w-3 mr-1" />
                  Тасдиқ
                </Button>
                <Button size="sm" variant="destructive" className="h-7 px-2" onClick={() => decide(r.id, "rejected")}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ),
          },
        ]}
      />
    </SmartCard>
  );
}
