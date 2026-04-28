import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileCheck, Clock, XCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

const STATUS_VARIANT: Record<string, "success" | "info" | "warn" | "danger" | "neutral"> = {
  verified: "success",
  paid: "success",
  submitted: "warn",
  rejected: "danger",
  pending: "info",
  not_submitted: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  verified: "Тасдиқшуда",
  paid: "Пардохтшуда",
  submitted: "Интизорӣ",
  rejected: "Радшуда",
  pending: "Дар баррасӣ",
  not_submitted: "Пешниҳод нашуда",
};

export default function ViceDeanContractsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [filter, setFilter] = useState<string>("all");

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["vd-contracts", facultyId, filter],
    enabled: !!facultyId,
    queryFn: async () => {
      let query = supabase
        .from("student_contracts")
        .select(`
          id, amount, paid_amount, balance_amount, status, contract_number,
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          )
        `)
        .eq("student.faculty_id", facultyId!);
      
      if (filter !== "all") {
        query = query.eq("status", filter as any);
      }
      
      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) throw error;
      return data as any[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("student_contracts")
        .update({ status: status as any })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vd-contracts"] });
      toast.success("Ҳолати шартнома навсозӣ шуд");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const stats = {
    total: contracts.length,
    pending: contracts.filter(c => c.status === "submitted").length,
    verified: contracts.filter(c => c.status === "verified").length,
    rejected: contracts.filter(c => c.status === "rejected").length,
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Wallet} tone="blue" />
        <SmartStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" />
        <SmartStatCard label="Тасдиқшуда" value={stats.verified} icon={FileCheck} tone="green" />
        <SmartStatCard label="Радшуда" value={stats.rejected} icon={XCircle} tone="rose" />
      </div>

      <SmartCard
        title={`Рӯйхати шартномаҳо`}
        number="01"
        action={
          <select
            className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Ҳама ҳолатҳо</option>
            <option value="submitted">Интизорӣ</option>
            <option value="verified">Тасдиқшуда</option>
            <option value="rejected">Радшуда</option>
            <option value="paid">Пардохтшуда</option>
            <option value="not_submitted">Пешниҳод нашуда</option>
          </select>
        }
      >
        <SmartTable
          rows={contracts}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон шартнома ёфт нашуд"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono uppercase tracking-tighter">
                    {r.contract_number || "БЕ РАҚАМ"}
                  </div>
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name ?? "—", width: "100px" },
            { 
              key: "amt", 
              header: "Маблағ", 
              numeric: true, 
              width: "100px",
              render: (r) => <span className="font-mono text-xs">{Number(r.amount).toLocaleString()}</span> 
            },
            { 
              key: "bal", 
              header: "Бақия", 
              numeric: true, 
              width: "100px",
              render: (r) => (
                <span className={`font-mono text-xs ${Number(r.balance_amount) > 0 ? "text-red-500 font-bold" : "text-green-600"}`}>
                  {Number(r.balance_amount).toLocaleString()}
                </span>
              ) 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "130px",
              render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{STATUS_LABEL[r.status] ?? r.status}</SmartBadge>,
            },
            {
              key: "action",
              header: "Амал",
              width: "160px",
              render: (r) => (r.status === "submitted" || r.status === "pending") ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 px-3 text-[10px] uppercase font-bold"
                    onClick={() => updateStatus.mutate({ id: r.id, status: "verified" })}
                    disabled={updateStatus.isPending}
                  >
                    Тасдиқ
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600"
                    onClick={() => updateStatus.mutate({ id: r.id, status: "rejected" })}
                    disabled={updateStatus.isPending}
                  >
                    Рад
                  </Button>
                </div>
              ) : null,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
