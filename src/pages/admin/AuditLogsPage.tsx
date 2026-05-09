import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import { 
  Search, ShieldAlert, History, UserCheck, 
  Smartphone, Download, ShieldCheck, Zap, 
  Clock, MapPin, Eye, Filter, Loader2, Info,
  Activity, ArrowUpRight, User, MoreHorizontal,
  ChevronRight
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { downloadCsv } from "@/lib/exportCsv";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const PAGE_SIZE = 15;

export default function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedLog, setSelectedLog] = useState<any>(null);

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

  const filteredLogs = logs.filter(l =>
    (l.action || "").toLowerCase().includes(search.toLowerCase()) ||
    (l.entity_type || "").toLowerCase().includes(search.toLowerCase()) ||
    (l.actor_email || "").toLowerCase().includes(search.toLowerCase())
  );

  const paged = filteredLogs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filteredLogs.length / PAGE_SIZE);

  const stats = {
    total: logs.length,
    today: logs.filter(l => format(new Date(l.created_at), "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")).length,
    uniqueUsers: new Set(logs.map(l => l.actor_id)).size,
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
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-600 shadow-sm border border-rose-500/10"><ShieldAlert className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Сабти амалҳои система</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <ShieldCheck className="h-3 w-3 text-emerald-500" /> Audit Logs & Security Monitoring
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
            <div className="relative group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Ҷустуҷӯи амал ё корбар..."
                className="h-10 pl-10 w-[280px] rounded-xl bg-white border-none shadow-none font-bold text-xs"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              />
            </div>
            <Button onClick={handleExport} disabled={filteredLogs.length === 0} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-slate-900 text-white">
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
           {[
             { label: "Ҳамагӣ амалҳо", value: stats.total, icon: History, tone: "blue", desc: "Сабтҳои умумӣ дар база" },
             { label: "Амалҳои имрӯз", value: stats.today, icon: Activity, tone: "rose", desc: "Дар 24 соати охир" },
             { label: "Корбарони фаъол", value: stats.uniqueUsers, icon: UserCheck, tone: "emerald", desc: "Истифодабарандагони беназир" },
           ].map((s, i) => (
             <div key={i} className="p-6 rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-6 hover:border-primary/10 transition-all cursor-default group">
                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", 
                  s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                  s.tone === "rose" ? "bg-rose-500 shadow-rose-500/20" : "bg-emerald-500 shadow-emerald-500/20")}>
                   <s.icon className="h-6 w-6" />
                </div>
                <div>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                   <p className="text-2xl font-black text-slate-800 leading-none mt-1.5">{s.value}</p>
                   <p className="text-[9px] font-bold text-slate-400 mt-2 uppercase tracking-tight">{s.desc}</p>
                </div>
             </div>
           ))}
        </div>

        {/* Logs Table */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/20 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="text-left py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-widest">Вақт ва Сана</th>
                  <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Корбар</th>
                  <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Амал</th>
                  <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Манбаъ / Ресурс</th>
                  <th className="text-right py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-widest">IP / Тафсилот</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}><td colSpan={5} className="p-4"><Skeleton className="h-12 w-full rounded-xl" /></td></tr>
                  ))
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-20 text-center text-slate-400 font-black uppercase text-xs tracking-widest">
                       Сабт ёфт нашуд
                    </td>
                  </tr>
                ) : (
                  paged.map((l: any) => (
                    <tr key={l.id} className="hover:bg-slate-50/50 transition-colors group cursor-pointer" onClick={() => setSelectedLog(l)}>
                      <td className="py-5 px-8">
                        <div className="flex flex-col">
                           <span className="text-xs font-black text-slate-800 tracking-tight">{format(new Date(l.created_at), "dd.MM.yyyy")}</span>
                           <span className="text-[10px] font-bold text-slate-400 mt-0.5">{format(new Date(l.created_at), "HH:mm:ss")}</span>
                        </div>
                      </td>
                      <td className="py-5 px-4">
                        <div className="flex items-center gap-3">
                           <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 font-black text-[10px]">
                              {l.actor_email ? l.actor_email[0].toUpperCase() : "S"}
                           </div>
                           <div className="flex flex-col">
                              <span className="text-[11px] font-black text-slate-900 leading-tight">
                                {l.actor_email || "Система / Автомат"}
                              </span>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Authorized Event</span>
                           </div>
                        </div>
                      </td>
                      <td className="py-5 px-4">
                         <SmartBadge variant="violet" className="text-[9px] font-black px-2.5 py-1 border-none bg-violet-50 text-violet-600">
                            {l.action}
                         </SmartBadge>
                      </td>
                      <td className="py-5 px-4">
                         <div className="flex items-center gap-2">
                            <Zap className="h-3 w-3 text-amber-500" />
                            <span className="text-[11px] font-black text-slate-600 uppercase tracking-tighter">{l.entity_type || "General"}</span>
                         </div>
                      </td>
                      <td className="py-5 px-8 text-right">
                         <div className="flex items-center justify-end gap-3 text-slate-300 group-hover:text-primary transition-colors">
                            <div className="flex flex-col items-end">
                               <span className="text-[10px] font-mono font-bold text-slate-500">{l.ip_address || "0.0.0.0"}</span>
                               <span className="text-[8px] font-black text-slate-400 uppercase flex items-center gap-1.5"><Info className="h-2.5 w-2.5" /> Details</span>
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
            <div className="p-8 border-t border-slate-50 bg-slate-50/30 flex items-center justify-between">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Намоиш {page * PAGE_SIZE + 1} - {Math.min((page + 1) * PAGE_SIZE, filteredLogs.length)} аз {filteredLogs.length}
               </p>
               <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    disabled={page === 0} 
                    onClick={() => setPage(page - 1)}
                    className="h-8 w-8 p-0 rounded-lg"
                  >
                    <ChevronRight className="h-4 w-4 rotate-180" />
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => (
                    <Button 
                      key={i} 
                      variant={page === i ? "default" : "ghost"} 
                      size="sm" 
                      onClick={() => setPage(i)}
                      className={cn("h-8 w-8 p-0 rounded-lg font-black text-[10px]", page === i ? "bg-slate-900 text-white" : "text-slate-400")}
                    >
                      {i + 1}
                    </Button>
                  ))}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    disabled={page === totalPages - 1} 
                    onClick={() => setPage(page + 1)}
                    className="h-8 w-8 p-0 rounded-lg"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
               </div>
            </div>
          )}
        </div>
      </div>

      {/* Details Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl">
          <div className="p-8 bg-slate-900 text-white flex flex-col items-center text-center gap-4">
             <div className="w-14 h-14 rounded-2xl bg-violet-500 text-white flex items-center justify-center shadow-xl shadow-violet-500/20 transform -rotate-3"><Info className="h-7 w-7" /></div>
             <div>
                <DialogTitle className="text-lg font-black">Тафсилоти Амал</DialogTitle>
                <p className="text-[9px] font-black text-white/40 uppercase tracking-widest mt-1.5">ID: {selectedLog?.id}</p>
             </div>
          </div>
          <div className="p-8 space-y-6 bg-white">
             <div className="grid grid-cols-2 gap-6">
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Вақт ва Сана</p>
                   <p className="text-xs font-bold text-slate-800">{selectedLog && format(new Date(selectedLog.created_at), "dd.MM.yyyy HH:mm:ss")}</p>
                </div>
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Манбаъ / Ресурс</p>
                   <p className="text-xs font-bold text-slate-800 uppercase">{selectedLog?.entity_type}</p>
                </div>
             </div>
             
             <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Техникӣ (JSON Details)</p>
                <pre className="text-[10px] font-mono text-slate-600 bg-white p-4 rounded-xl border border-slate-100 overflow-auto max-h-[300px]">
                   {selectedLog?.new_values ? JSON.stringify(selectedLog.new_values, null, 2) : "Маълумоти иловагӣ мавҷуд нест."}
                </pre>
             </div>

             <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 font-black text-sm">
                   {selectedLog?.actor_email ? selectedLog.actor_email[0].toUpperCase() : "S"}
                </div>
                <div>
                   <p className="text-[11px] font-black text-slate-900 leading-none">
                      {selectedLog?.actor_email || "Система"}
                   </p>
                   <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase">Email-и масъул</p>
                </div>
             </div>
          </div>
          <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
             <Button onClick={() => setSelectedLog(null)} className="h-11 px-10 rounded-xl font-black text-[10px] uppercase tracking-widest bg-slate-900 text-white">Пӯшидан</Button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
