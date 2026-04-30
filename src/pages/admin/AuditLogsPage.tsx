import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard, SmartPagination } from "@/components/smart";
import { Search, ShieldAlert, History, UserCheck, Smartphone, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { downloadCsv } from "@/lib/exportCsv";

const PAGE_SIZE = 25;

export default function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select(`
          id, action, created_at, resource_type, ip_address, details,
          profile:profiles!audit_logs_user_id_fkey(first_name, last_name, avatar_url)
        `)
        .order("created_at", { ascending: false })
        .limit(300);
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filteredLogs = logs.filter(l =>
    l.action.toLowerCase().includes(search.toLowerCase()) ||
    l.resource_type?.toLowerCase().includes(search.toLowerCase()) ||
    (l.profile?.last_name + " " + l.profile?.first_name).toLowerCase().includes(search.toLowerCase())
  );

  const paged = filteredLogs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const stats = {
    total: logs.length,
    today: logs.filter(l => format(new Date(l.created_at), "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")).length,
    uniqueUsers: new Set(logs.map(l => l.user_id)).size,
  };

  const handleExport = () => {
    downloadCsv(`audit-logs-${new Date().toISOString().slice(0, 10)}.csv`, filteredLogs.map((l) => ({
      date: format(new Date(l.created_at), "dd.MM.yyyy HH:mm:ss"),
      user: l.profile ? `${l.profile.last_name} ${l.profile.first_name}` : "system",
      action: l.action,
      resource: l.resource_type ?? "",
      ip: l.ip_address ?? "",
      details: l.details ? JSON.stringify(l.details) : "",
    })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldAlert className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Сабти амалҳои система (Audit Logs)</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳамагӣ амалҳо" value={stats.total} icon={History} tone="blue" />
        <SmartStatCard label="Имрӯз" value={stats.today} icon={Smartphone} tone="rose" />
        <SmartStatCard label="Корбарони фаъол" value={stats.uniqueUsers} icon={UserCheck} tone="green" />
      </div>

      <SmartCard
        title="Рӯйхати амалҳо"
        number="01"
        action={
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯ..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(0); }}
                className="h-9 pl-9 text-xs rounded-xl border-slate-200 bg-slate-50 focus:bg-white"
              />
            </div>
            <Button size="sm" variant="outline" className="h-9" onClick={handleExport} disabled={filteredLogs.length === 0}>
              <Download className="h-3.5 w-3.5 mr-1" /> CSV
            </Button>
          </div>
        }
      >
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : (
          <>
        <SmartTable
          rows={paged}
          rowKey={(r) => r.id}
          emptyMessage="Ягон сабт ёфт нашуд"
          columns={[
            { 
              key: "date", 
              header: "Вақт", 
              width: "160px",
              render: (r) => (
                <div className="text-xs font-mono text-muted-foreground">
                  {format(new Date(r.created_at), "dd.MM.yyyy HH:mm:ss")}
                </div>
              ) 
            },
            { 
              key: "user", 
              header: "Корбар", 
              render: (r) => (
                <div className="font-semibold text-sm">
                  {r.profile ? `${r.profile.last_name} ${r.profile.first_name}` : "Система / Робот"}
                </div>
              ) 
            },
            { 
              key: "action", 
              header: "Амал", 
              render: (r) => (
                <div className="flex items-center gap-2">
                  <SmartBadge variant="violet">{r.action}</SmartBadge>
                  <span className="text-[10px] text-muted-foreground font-mono">{r.resource_type}</span>
                </div>
              ) 
            },
            { 
              key: "ip", 
              header: "IP / Шарҳ", 
              render: (r) => (
                <div className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                  {r.ip_address || "—"} {r.details ? JSON.stringify(r.details) : ""}
                </div>
              ) 
            },
          ]}
        />
        <SmartPagination total={filteredLogs.length} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </>
        )}
      </SmartCard>
    </div>
  );
}
