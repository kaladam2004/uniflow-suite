import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import {
  Search, ShieldAlert, History, UserCheck,
  Download, ShieldCheck, Zap,
  Activity, Info, ChevronRight
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

const PAGE_SIZE = 15;

const ACCENT: Record<string, { bg: string; glow: string }> = {
  blue:    { bg: "hsl(217 91% 60%)", glow: "hsl(217 91% 60% / 0.2)" },
  rose:    { bg: "hsl(347 89% 61%)", glow: "hsl(347 89% 61% / 0.2)" },
  emerald: { bg: "hsl(160 84% 39%)", glow: "hsl(160 84% 39% / 0.2)" },
  violet:  { bg: "hsl(258 90% 66%)", glow: "hsl(258 90% 66% / 0.2)" },
};

export default function AuditLogsPage() {
  const [search, setSearch]       = useState("");
  const [page, setPage]           = useState(0);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [actionFilter, setActionFilter] = useState<string | null>(null);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs-premium-v3"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, action, created_at, entity_type, ip_address, new_values, actor_id, actor_email")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const uniqueActions = Array.from(new Set(logs.map((l: any) => l.action).filter(Boolean))).slice(0, 8);

  const filteredLogs = logs.filter((l: any) => {
    const ms = (l.action || "").toLowerCase().includes(search.toLowerCase()) ||
               (l.entity_type || "").toLowerCase().includes(search.toLowerCase()) ||
               (l.actor_email || "").toLowerCase().includes(search.toLowerCase());
    const ma = !actionFilter || l.action === actionFilter;
    return ms && ma;
  });

  const paged      = filteredLogs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filteredLogs.length / PAGE_SIZE);

  const stats = {
    total:       logs.length,
    today:       logs.filter((l: any) => format(new Date(l.created_at), "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")).length,
    uniqueUsers: new Set(logs.map((l: any) => l.actor_id)).size,
  };

  const handleExport = () => {
    if (!filteredLogs.length) return;
    const ws = XLSX.utils.json_to_sheet(filteredLogs.map((l: any) => ({
      "Сана":      format(new Date(l.created_at), "dd.MM.yyyy HH:mm:ss"),
      "Корбар":    l.actor_email || "система",
      "Амал":      l.action ?? "",
      "Манбаъ":    l.entity_type ?? "",
      "IP-суроға": l.ip_address ?? "",
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Журнал");
    XLSX.writeFile(wb, `журнал_амалҳо_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const kpis = [
    { label: "Ҳамагӣ амалҳо",     value: stats.total,       icon: History,   tone: "blue",    desc: "Сабтҳои умумӣ" },
    { label: "Имрӯз",              value: stats.today,       icon: Activity,  tone: "rose",    desc: "Дар 24 соати охир" },
    { label: "Корбарони фаъол",    value: stats.uniqueUsers, icon: UserCheck, tone: "emerald", desc: "Беназир" },
  ];

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 animate-in fade-in duration-500" style={{ backgroundColor: "hsl(var(--background))" }}>
      <div className="max-w-[1600px] mx-auto px-6 md:px-10 py-8 md:py-10 space-y-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Амнияти система</p>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: "hsl(347 89% 61% / 0.12)" }}>
                <ShieldAlert className="h-6 w-6" style={{ color: "hsl(347 89% 61%)" }} />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight leading-none" style={{ color: "hsl(var(--foreground))" }}>Журнали Амалҳо</h1>
                <div className="flex items-center gap-2 mt-1.5">
                  <ShieldCheck className="h-3 w-3" style={{ color: "hsl(160 84% 39%)" }} />
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Назорат ва пайгирии амалҳо
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                placeholder="Ҷустуҷӯи амал ё корбар..."
                className="h-10 pl-10 w-[260px] rounded-xl border-border bg-card font-bold text-xs"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              />
            </div>
            <Button
              onClick={handleExport}
              disabled={filteredLogs.length === 0}
              className="h-10 px-6 rounded-xl gap-2 font-black text-[10px] uppercase tracking-widest text-white"
              style={{ backgroundColor: "hsl(222 47% 11%)" }}
            >
              <Download className="h-4 w-4" /> Экспорт Excel
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {kpis.map((k, i) => {
            const ac = ACCENT[k.tone] ?? ACCENT.blue;
            return (
              <div key={i} className="p-6 rounded-[2.2rem] border border-border shadow-xl flex items-center gap-6 hover:border-primary/10 transition-all cursor-default group" style={{ backgroundColor: "hsl(var(--card))" }}>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform" style={{ backgroundColor: ac.bg, boxShadow: `0 12px 24px ${ac.glow}` }}>
                  <k.icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{k.label}</p>
                  <p className="text-2xl font-black leading-none mt-1.5" style={{ color: "hsl(var(--foreground))" }}>{k.value}</p>
                  <p className="text-[9px] font-bold uppercase tracking-tight mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>{k.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action type filter chips */}
        {uniqueActions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { setActionFilter(null); setPage(0); }}
              className={cn("h-8 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-border", !actionFilter ? "text-white" : "")}
              style={!actionFilter ? { backgroundColor: "hsl(var(--foreground))", color: "hsl(var(--background))", borderColor: "transparent" } : { backgroundColor: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
            >
              Ҳама
            </button>
            {uniqueActions.map((action) => (
              <button
                key={action}
                onClick={() => { setActionFilter(action === actionFilter ? null : action); setPage(0); }}
                className={cn("h-8 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-border")}
                style={actionFilter === action
                  ? { backgroundColor: "hsl(258 90% 66%)", color: "white", borderColor: "transparent" }
                  : { backgroundColor: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
              >
                {action}
              </button>
            ))}
          </div>
        )}

        {/* Logs Table */}
        <div className="rounded-[2.5rem] border border-border shadow-2xl overflow-hidden" style={{ backgroundColor: "hsl(var(--card))" }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border" style={{ backgroundColor: "hsl(var(--muted) / 0.5)" }}>
                  {["Вақт ва Сана", "Корбар", "Амал", "Манбаъ", "IP / Тафсилот"].map((h, i) => (
                    <th key={i} className={cn("py-5 text-[10px] font-black uppercase tracking-widest", i === 0 ? "text-left px-8" : i === 4 ? "text-right px-8" : "text-left px-4")} style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}><td colSpan={5} className="p-4"><Skeleton className="h-12 w-full rounded-xl" /></td></tr>
                  ))
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-20 text-center font-black uppercase text-xs tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                      Сабт ёфт нашуд
                    </td>
                  </tr>
                ) : (
                  paged.map((l: any) => (
                    <tr key={l.id} className="transition-colors group cursor-pointer hover:bg-muted/40" onClick={() => setSelectedLog(l)}>
                      <td className="py-5 px-8">
                        <div className="flex flex-col">
                          <span className="text-xs font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{format(new Date(l.created_at), "dd.MM.yyyy")}</span>
                          <span className="text-[10px] font-bold mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(l.created_at), "HH:mm:ss")}</span>
                        </div>
                      </td>
                      <td className="py-5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg flex items-center justify-center font-black text-[10px]" style={{ backgroundColor: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                            {l.actor_email ? l.actor_email[0].toUpperCase() : "С"}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[11px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>{l.actor_email || "Система / Автомат"}</span>
                            <span className="text-[9px] font-bold uppercase tracking-tighter" style={{ color: "hsl(var(--muted-foreground))" }}>Иҷозатдошта</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-5 px-4">
                        <SmartBadge variant="violet" className="text-[9px] font-black px-2.5 py-1 border-none">{l.action}</SmartBadge>
                      </td>
                      <td className="py-5 px-4">
                        <div className="flex items-center gap-2">
                          <Zap className="h-3 w-3" style={{ color: "hsl(38 92% 50%)" }} />
                          <span className="text-[11px] font-black uppercase tracking-tighter" style={{ color: "hsl(var(--foreground))" }}>{l.entity_type || "Умумӣ"}</span>
                        </div>
                      </td>
                      <td className="py-5 px-8 text-right">
                        <div className="flex items-center justify-end gap-3" style={{ color: "hsl(var(--muted-foreground))" }}>
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] font-mono font-bold" style={{ color: "hsl(var(--foreground))" }}>{l.ip_address || "0.0.0.0"}</span>
                            <span className="text-[8px] font-black uppercase flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><Info className="h-2.5 w-2.5" /> Тафсилот</span>
                          </div>
                          <ChevronRight className="h-4 w-4" />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="p-8 border-t border-border flex items-center justify-between" style={{ backgroundColor: "hsl(var(--muted) / 0.3)" }}>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                Намоиш {page * PAGE_SIZE + 1} – {Math.min((page + 1) * PAGE_SIZE, filteredLogs.length)} аз {filteredLogs.length}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)} className="h-8 w-8 p-0 rounded-lg">
                  <ChevronRight className="h-4 w-4 rotate-180" />
                </Button>
                {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => (
                  <Button key={i} variant={page === i ? "default" : "ghost"} size="sm" onClick={() => setPage(i)} className={cn("h-8 w-8 p-0 rounded-lg font-black text-[10px]")} style={page === i ? { backgroundColor: "hsl(222 47% 11%)", color: "white" } : { color: "hsl(var(--muted-foreground))" }}>
                    {i + 1}
                  </Button>
                ))}
                <Button variant="ghost" size="sm" disabled={page === totalPages - 1} onClick={() => setPage(page + 1)} className="h-8 w-8 p-0 rounded-lg">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Details Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl [&>button]:hidden">
          <div className="p-8 text-white flex flex-col items-center text-center gap-4" style={{ backgroundColor: "hsl(222 47% 11%)" }}>
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl text-white transform -rotate-3" style={{ backgroundColor: "hsl(258 90% 66%)", boxShadow: "0 16px 32px hsl(258 90% 66% / 0.3)" }}>
              <Info className="h-7 w-7" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black">Тафсилоти Амал</DialogTitle>
              <p className="text-[9px] font-black uppercase tracking-widest mt-1.5" style={{ color: "hsl(215 20% 65%)" }}>ID: {selectedLog?.id}</p>
            </div>
          </div>
          <div className="p-8 space-y-6" style={{ backgroundColor: "hsl(var(--card))" }}>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Вақт ва Сана</p>
                <p className="text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>{selectedLog && format(new Date(selectedLog.created_at), "dd.MM.yyyy HH:mm:ss")}</p>
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Манбаъ / Ресурс</p>
                <p className="text-xs font-bold uppercase" style={{ color: "hsl(var(--foreground))" }}>{selectedLog?.entity_type}</p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-muted border border-border">
              <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>JSON Тафсилот</p>
              <pre className="text-[10px] font-mono p-4 rounded-xl border border-border overflow-auto max-h-[280px]" style={{ backgroundColor: "hsl(var(--background))", color: "hsl(var(--foreground))" }}>
                {selectedLog?.new_values ? JSON.stringify(selectedLog.new_values, null, 2) : "Маълумоти иловагӣ мавҷуд нест."}
              </pre>
            </div>
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-xl flex items-center justify-center font-black text-sm" style={{ backgroundColor: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                {selectedLog?.actor_email ? selectedLog.actor_email[0].toUpperCase() : "С"}
              </div>
              <div>
                <p className="text-[11px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>{selectedLog?.actor_email || "Система"}</p>
                <p className="text-[9px] font-bold mt-1 uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Email масъул</p>
              </div>
            </div>
          </div>
          <div className="p-6 border-t border-border flex justify-end" style={{ backgroundColor: "hsl(var(--muted))" }}>
            <Button onClick={() => setSelectedLog(null)} className="h-11 px-10 rounded-xl font-black text-[10px] uppercase tracking-widest text-white" style={{ backgroundColor: "hsl(222 47% 11%)" }}>Пӯшидан</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
