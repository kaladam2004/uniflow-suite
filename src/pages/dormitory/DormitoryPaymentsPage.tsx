import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Receipt, CheckCircle, CreditCard, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function DormitoryPaymentsPage() {
  const qc = useQueryClient();

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ["dorm-payments-merged"],
    queryFn: async () => {
      // Merging allocations with payment status (stored in notes for now as a fallback)
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, student_id, notes, start_date,
          student:students!inner(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .eq("is_active", true)
        .order("start_date", { ascending: false });
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const confirmPayment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("dorm_allocations")
        .update({ notes: "PAID:" + new Date().toISOString() } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-payments-merged"] });
      toast.success("Пардохт бо муваффақият сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const stats = {
    paid: payments.filter(p => p.notes?.startsWith("PAID:")).length,
    unpaid: payments.filter(p => !p.notes?.startsWith("PAID:")).length,
    total: payments.length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Receipt className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Назорати пардохтҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳамаи сокинон" value={stats.total} icon={Receipt} tone="blue" />
        <SmartStatCard label="Пардохтшуда" value={stats.paid} icon={CheckCircle} tone="green" />
        <SmartStatCard label="Қарздор" value={stats.unpaid} icon={AlertCircle} tone="rose" />
      </div>

      <SmartCard title="Дафтари пардохтҳо" number="01">
        <SmartTable
          rows={payments}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Маълумот ёфт нашуд"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</div>
                  <div className="text-[10px] text-muted-foreground font-mono">{r.student?.student_id_number}</div>
                </div>
              ) 
            },
            { 
              key: "amount", 
              header: "Маблағ (сол)", 
              width: "120px",
              render: () => <span className="font-mono text-xs font-bold">2,400 TJS</span> 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "140px",
              render: (r) => {
                const isPaid = r.notes?.startsWith("PAID:");
                return (
                  <SmartBadge variant={isPaid ? "success" : "danger"}>
                    {isPaid ? "ПАРДОХТШУДА" : "ҚАРЗДОР"}
                  </SmartBadge>
                );
              }
            },
            {
              key: "info",
              header: "Таърихи пардохт",
              render: (r) => {
                const isPaid = r.notes?.startsWith("PAID:");
                if (!isPaid) return <span className="text-[10px] text-muted-foreground italic">Маълумот нест</span>;
                const date = r.notes.split(":")[1];
                return <span className="text-[10px] font-medium text-emerald-600">Сана: {format(new Date(date), "dd.MM.yyyy HH:mm")}</span>;
              }
            },
            {
              key: "actions",
              header: "Амал",
              width: "160px",
              render: (r) => !r.notes?.startsWith("PAID:") ? (
                <Button 
                  size="sm" 
                  className="h-7 px-3 text-[10px] uppercase font-black tracking-widest bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => confirmPayment.mutate(r.id)}
                  disabled={confirmPayment.isPending}
                >
                  <CreditCard className="h-3 w-3 mr-1.5" /> Пардохт шуд
                </Button>
              ) : null,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
