import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { toast } from "sonner";
import { FileText, CheckCircle, XCircle, FilePlus, Archive } from "lucide-react";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll: "Қабул",
  expel: "Ихроҷ",
  academic_leave: "Таътил",
  reinstate: "Барқарорсозӣ",
  transfer: "Интиқол",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа",
  issued: "Тасдиқшуда",
  executed: "Иҷрошуда",
  archived: "Бойгонӣ",
  rejected: "Радшуда",
};

const STATUS_VARIANT: Record<string, "success" | "info" | "warn" | "danger" | "neutral" | "violet"> = {
  draft: "neutral",
  issued: "info",
  executed: "success",
  archived: "violet",
  rejected: "danger",
};

export default function RegistrarOrdersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["registrar-orders", filter],
    queryFn: async () => {
      let q = supabase
        .from("student_orders")
        .select(`
          id, order_number, order_type, status, reason, order_date, created_at,
          student:students!student_orders_student_id_fkey(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      
      if (filter !== "all") q = q.eq("status", filter as any);
      
      const { data, error } = await q;
      if (error) throw error;
      return data as any[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const payload: any = { status };
      if (status === "issued") {
        payload.issued_by = user?.id;
        payload.issued_at = new Date().toISOString();
      }
      const { error } = await supabase.from("student_orders").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["registrar-orders"] });
      toast.success("Фармон навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const stats = {
    total: orders.length,
    draft: orders.filter(o => o.status === "draft").length,
    issued: orders.filter(o => o.status === "issued").length,
    executed: orders.filter(o => o.status === "executed").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <FileText className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Фармонҳои таълимӣ</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={FileText} tone="blue" />
        <SmartStatCard label="Лоиҳа" value={stats.draft} icon={FilePlus} tone="neutral" />
        <SmartStatCard label="Тасдиқшуда" value={stats.issued} icon={CheckCircle} tone="info" />
        <SmartStatCard label="Иҷрошуда" value={stats.executed} icon={Archive} tone="green" />
      </div>

      <SmartCard 
        title="Рӯйхати фармонҳо" 
        number="01"
        action={
          <select
            className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Ҳама ҳолатҳо</option>
            <option value="draft">Лоиҳа</option>
            <option value="issued">Тасдиқшуда</option>
            <option value="executed">Иҷрошуда</option>
            <option value="rejected">Радшуда</option>
          </select>
        }
      >
        <SmartTable
          rows={orders}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон фармон ёфт нашуд"}
          columns={[
            { 
              key: "num", 
              header: "№ Фармон", 
              width: "120px",
              render: (r) => <span className="font-mono text-xs font-bold">{r.order_number || "БЕ РАҚАМ"}</span> 
            },
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div className="font-medium text-sm">
                  {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                </div>
              ) 
            },
            { 
              key: "type", 
              header: "Намуд", 
              width: "120px",
              render: (r) => <SmartBadge variant="violet">{ORDER_TYPE_LABEL[r.order_type] || r.order_type}</SmartBadge> 
            },
            { 
              key: "date", 
              header: "Сана", 
              width: "100px",
              render: (r) => <span className="text-xs">{r.order_date ? format(new Date(r.order_date), "dd.MM.yyyy") : "—"}</span> 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status] || "neutral"}>{STATUS_LABEL[r.status] || r.status}</SmartBadge>,
            },
            {
              key: "action",
              header: "Амал",
              width: "180px",
              render: (r) => r.status === "draft" ? (
                <div className="flex gap-2">
                  <Button size="sm" className="h-7 px-3 text-[10px] uppercase font-bold"
                    onClick={() => updateStatus.mutate({ id: r.id, status: "issued" })}
                    disabled={updateStatus.isPending}>
                    Тасдиқ
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600"
                    onClick={() => updateStatus.mutate({ id: r.id, status: "rejected" })}
                    disabled={updateStatus.isPending}>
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
