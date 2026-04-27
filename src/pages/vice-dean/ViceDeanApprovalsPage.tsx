import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Check, X, FileText } from "lucide-react";
import { toast } from "sonner";

interface Row {
  id: string;
  studentName: string;
  groupName: string;
  amount: number;
  contractNumber: string | null;
  fileUrl: string | null;
  submittedAt: string | null;
}

export default function ViceDeanApprovalsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!facultyId) return;
    setLoading(true);
    const { data } = await supabase
      .from("student_contracts")
      .select("id, amount, contract_number, file_url, created_at, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
      .eq("student.faculty_id", facultyId)
      .eq("status", "submitted")
      .order("created_at", { ascending: false });

    setRows(
      ((data as any[]) ?? []).map((c) => ({
        id: c.id,
        studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
        groupName: c.student?.group?.name ?? "—",
        amount: Number(c.amount) || 0,
        contractNumber: c.contract_number,
        fileUrl: c.file_url,
        submittedAt: c.created_at,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [facultyId]);

  const decide = async (id: string, status: "verified" | "rejected") => {
    const { error } = await supabase.from("student_contracts").update({ status }).eq("id", id);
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
          { key: "num", header: "№", render: (r) => <span className="font-mono text-xs">{r.contractNumber ?? "—"}</span>, width: "100px" },
          { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName, width: "100px" },
          { key: "amt", header: "Маблағ (TJS)", render: (r) => r.amount.toLocaleString(), numeric: true, width: "120px" },
          {
            key: "file",
            header: "Файл",
            width: "60px",
            render: (r) =>
              r.fileUrl ? (
                <a href={r.fileUrl} target="_blank" rel="noreferrer" className="text-[hsl(var(--sm-blue))]">
                  <FileText className="h-4 w-4" />
                </a>
              ) : (
                <span className="text-[hsl(var(--sm-text-muted))]">—</span>
              ),
          },
          {
            key: "date",
            header: "Сана",
            width: "120px",
            render: (r) => <span className="text-xs">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
          },
          {
            key: "actions",
            header: "Амалҳо",
            width: "180px",
            render: (r) => (
              <div className="flex gap-1 justify-end">
                <Button size="sm" variant="default" className="h-7 px-2" onClick={() => decide(r.id, "verified")}>
                  <Check className="h-3 w-3 mr-1" /> Тасдиқ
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
