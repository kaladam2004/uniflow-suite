import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { toast } from "sonner";
import { ShieldCheck, UserX, AlertCircle, FileCheck, CheckCircle2 } from "lucide-react";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll: "Қабул",
  expel: "Ихроҷ",
  academic_leave: "Таътил",
  reinstate: "Барқарорсозӣ",
  transfer: "Интиқол",
};

export default function RectorOrdersPage() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["rector-orders"],
    queryFn: async () => {
      // Rector only sees orders that are 'issued' and need final 'executed' status
      const { data, error } = await supabase
        .from("student_orders")
        .select(`
          id, order_number, order_type, status, reason, order_date, created_at,
          student:students!student_orders_student_id_fkey(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .eq("status", "issued")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const finalizeOrder = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_orders").update({ status: "executed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders"] });
      toast.success("Фармон ниҳоӣ шуд (Executed)");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const stats = {
    expel: orders.filter(o => o.order_type === "expel").length,
    academic: orders.filter(o => o.order_type === "academic_leave").length,
    waiting: orders.length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Тасдиқи ниҳоии фармонҳо</h1>
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">Rector's Approval Queue</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Инзори ихроҷ" value={stats.expel} icon={UserX} tone="rose" />
        <SmartStatCard label="Таътили академӣ" value={stats.academic} icon={AlertCircle} tone="amber" />
        <SmartStatCard label="Ҳамагӣ барои тасдиқ" value={stats.waiting} icon={FileCheck} tone="blue" />
      </div>

      <SmartCard 
        title="Навбати тасдиқи ниҳоӣ" 
        number="01"
        description="Фармонҳое, ки аз тарафи Департаменти таълим омода шудаанд"
      >
        <SmartTable
          rows={orders}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон фармон барои тасдиқ нест"}
          columns={[
            { 
              key: "num", 
              header: "№ Фармон", 
              width: "120px",
              render: (r) => <span className="font-mono text-xs font-bold text-primary">{r.order_number || "БЕ РАҚАМ"}</span> 
            },
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div className="font-semibold text-sm">
                  {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                </div>
              ) 
            },
            { 
              key: "type", 
              header: "Намуд", 
              width: "120px",
              render: (r) => <SmartBadge variant={r.order_type === "expel" ? "danger" : "info"}>{ORDER_TYPE_LABEL[r.order_type] || r.order_type}</SmartBadge> 
            },
            { 
              key: "reason", 
              header: "Сабаб", 
              render: (r) => <span className="text-xs text-muted-foreground italic line-clamp-1">{r.reason || "—"}</span> 
            },
            { 
              key: "date", 
              header: "Санаи интишор", 
              width: "120px",
              render: (r) => <span className="text-xs">{format(new Date(r.created_at), "dd.MM.yyyy HH:mm")}</span> 
            },
            {
              key: "actions",
              header: "Амал",
              width: "150px",
              render: (r) => (
                <Button size="sm" className="h-8 px-4 text-[10px] uppercase font-black tracking-widest bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => finalizeOrder.mutate(r.id)}
                  disabled={finalizeOrder.isPending}>
                  <CheckCircle2 className="h-3 w-3 mr-1.5" /> ТАСДИҚИ НИҲОӢ
                </Button>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
