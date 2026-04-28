import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { FileCheck, Clock, CheckCircle, XCircle, ListOrdered } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

type AppStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted" | "allocated";

const STATUS_LABEL: Record<AppStatus, string> = {
  submitted: "Пешниҳодшуда",
  under_review: "Дар баррасӣ",
  approved: "Тасдиқшуда",
  rejected: "Радшуда",
  waitlisted: "Дар навбат",
  allocated: "Тақсимшуда",
};

const STATUS_VARIANT: Record<AppStatus, "success" | "warn" | "danger" | "info" | "neutral" | "violet"> = {
  submitted: "info",
  under_review: "warn",
  approved: "success",
  rejected: "danger",
  waitlisted: "violet",
  allocated: "success",
};

export default function DormitoryApplicationsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["dorm-applications", filter],
    queryFn: async () => {
      let q = supabase
        .from("dorm_applications")
        .select(`
          id, reason, status, created_at,
          student:students!inner(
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
    mutationFn: async ({ id, status }: { id: string; status: AppStatus }) => {
      const { error } = await supabase
        .from("dorm_applications")
        .update({ status } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      toast.success("Ҳолати дархост навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const stats = {
    total: applications.length,
    pending: applications.filter(a => ["submitted", "under_review"].includes(a.status)).length,
    waitlisted: applications.filter(a => a.status === "waitlisted").length,
    approved: applications.filter(a => ["approved", "allocated"].includes(a.status)).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Дархостҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={FileCheck} tone="blue" />
        <SmartStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" />
        <SmartStatCard label="Навбат" value={stats.waitlisted} icon={ListOrdered} tone="violet" />
        <SmartStatCard label="Тасдиқ" value={stats.approved} icon={CheckCircle} tone="green" />
      </div>

      <SmartCard 
        title="Рӯйхати дархостҳо" 
        number="01"
        action={
          <select
            className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Ҳама ҳолатҳо</option>
            <option value="submitted">Пешниҳодшуда</option>
            <option value="waitlisted">Дар навбат</option>
            <option value="approved">Тасдиқшуда</option>
            <option value="rejected">Радшуда</option>
          </select>
        }
      >
        <SmartTable
          rows={applications}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Дархост нест"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {r.student?.student_id_number}
                  </div>
                </div>
              ) 
            },
            { key: "reason", header: "Сабаб", render: (r) => <span className="text-xs text-muted-foreground line-clamp-1">{r.reason ?? "—"}</span> },
            { 
              key: "date", 
              header: "Сана", 
              width: "100px",
              render: (r) => <span className="text-xs">{r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}</span> 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status as AppStatus] ?? "neutral"}>{STATUS_LABEL[r.status as AppStatus] ?? r.status}</SmartBadge>,
            },
            {
              key: "action",
              header: "Амал",
              width: "220px",
              render: (r) => (r.status === "submitted" || r.status === "under_review" || r.status === "waitlisted") ? (
                <div className="flex gap-1.5">
                  <Button size="sm" className="h-7 px-3 text-[10px] uppercase font-bold"
                    onClick={() => updateStatus.mutate({ id: r.id, status: "approved" })}
                    disabled={updateStatus.isPending}>
                    Тасдиқ
                  </Button>
                  {r.status !== "waitlisted" && (
                    <Button size="sm" variant="outline" className="h-7 px-3 text-[10px] uppercase font-bold"
                      onClick={() => updateStatus.mutate({ id: r.id, status: "waitlisted" })}
                      disabled={updateStatus.isPending}>
                      Навбат
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600 border-red-100"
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
