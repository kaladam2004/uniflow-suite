import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Wallet, CheckCircle2, AlertCircle, Clock } from "lucide-react";

const STATUS_VARIANT: Record<string, "success" | "info" | "warn" | "danger" | "neutral"> = {
  verified: "success",
  paid: "success",
  submitted: "warn",
  rejected: "danger",
  pending: "info",
  not_submitted: "neutral",
};

const STATUS_LABELS: Record<string, string> = {
  verified: "Тасдиқшуда",
  paid: "Пардохтшуда",
  submitted: "Дар интизорӣ",
  rejected: "Радшуда",
  pending: "Баррасӣ",
  not_submitted: "Лоиҳа",
};

export default function DeanContractsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["dean-contracts", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select(`
          id, amount, paid_amount, balance_amount, status, contract_number,
          student:students!inner(
            faculty_id, 
            profile:profiles!students_user_id_fkey(first_name, last_name), 
            group:groups(name)
          )
        `)
        .eq("student.faculty_id", facultyId!)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const stats = {
    total: contracts.length,
    paid: contracts.filter(c => c.status === "paid" || c.status === "verified").length,
    debt: contracts.filter(c => Number(c.balance_amount) > 0).length,
    pending: contracts.filter(c => c.status === "submitted" || c.status === "pending").length,
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <Wallet className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Шартномаҳои факултет</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Wallet} tone="blue" />
        <SmartStatCard label="Пардохтшуда" value={stats.paid} icon={CheckCircle2} tone="green" />
        <SmartStatCard label="Бақияи пардохт" value={stats.debt} icon={AlertCircle} tone="rose" />
        <SmartStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" />
      </div>

      <SmartCard title="Рӯйхати муфассали шартномаҳо" number="01">
        <SmartTable
          rows={contracts}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Шартнома ёфт нашуд"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div>
                  <div className="font-bold text-slate-800">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    № {r.contract_number || "—"}
                  </div>
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name ?? "—", width: "100px" },
            { 
              key: "amt", 
              header: "Маблағ", 
              numeric: true, 
              width: "110px",
              render: (r) => <span className="font-mono text-xs font-bold">{Number(r.amount).toLocaleString()}</span> 
            },
            { 
              key: "paid", 
              header: "Пардохт", 
              numeric: true, 
              width: "110px",
              render: (r) => <span className="font-mono text-xs text-emerald-600 font-bold">{Number(r.paid_amount).toLocaleString()}</span> 
            },
            { 
              key: "bal", 
              header: "Бақия", 
              numeric: true, 
              width: "110px",
              render: (r) => (
                <span className={`font-mono text-xs font-black ${Number(r.balance_amount) > 0 ? "text-rose-500" : "text-slate-300"}`}>
                  {Number(r.balance_amount).toLocaleString()}
                </span>
              ) 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"} className="text-[9px] uppercase tracking-tighter">
                  {STATUS_LABELS[r.status] ?? r.status}
                </SmartBadge>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
