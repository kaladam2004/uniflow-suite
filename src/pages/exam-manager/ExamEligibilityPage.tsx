import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  ClipboardCheck, Search, Filter, ShieldCheck, ShieldAlert, 
  User, CreditCard, ChevronRight, ArrowRight, UserCheck, 
  UserX, Sparkles, Layers, Info
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ExamEligibilityPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["exam-eligibility-students"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, course, profile:profiles(first_name, last_name, avatar_url), group:groups(name)")
        .is("deleted_at", null)
        .order("student_id_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: contracts = [], isLoading: contractsLoading } = useQuery({
    queryKey: ["exam-eligibility-contracts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("student_id, status, balance_amount");
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = studentsLoading || contractsLoading;

  const allRows = useMemo(() => {
    const contractMap = new Map<string, any>();
    for (const c of contracts as any[]) {
      if (!contractMap.has(c.student_id)) contractMap.set(c.student_id, c);
    }
    return (students as any[]).map((s) => {
      const contract = contractMap.get(s.id);
      const eligible =
        contract &&
        contract.status === "active" &&
        (contract.balance_amount ?? 0) <= 0;
      return { ...s, contract, eligible: eligible ?? false };
    });
  }, [students, contracts]);

  const filteredRows = useMemo(() => {
    return allRows.filter(row => {
      const matchesSearch = 
        `${(row.profile as any)?.first_name} ${(row.profile as any)?.last_name} ${row.student_id_number}`
        .toLowerCase().includes(search.toLowerCase());
      
      const matchesStatus = 
        statusFilter === "all" || 
        (statusFilter === "eligible" && row.eligible) ||
        (statusFilter === "blocked" && !row.eligible);

      return matchesSearch && matchesStatus;
    });
  }, [allRows, search, statusFilter]);

  const eligibleCount = allRows.filter((r) => r.eligible).length;
  const notEligibleCount = allRows.length - eligibleCount;

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ClipboardCheck className="h-3 w-3 mr-1" />
              Назорати дастрасӣ
            </div>
            <h1 className="premium-h1">Санҷиши иҷозат</h1>
            <p className="premium-subtitle">Рӯйхати донишҷӯёне, ки ба имтиҳонҳо роҳ дода мешаванд (дар асоси шартнома).</p>
          </div>
          
          <div className="flex items-center gap-3 p-1.5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm shrink-0">
             <div className="flex items-center gap-2 px-4 py-2 bg-white/60 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Системаи автоматикӣ
             </div>
          </div>
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
           <div className="premium-card p-6 flex items-center gap-5 group hover:border-emerald-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform">
                 <UserCheck className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800">{isLoading ? <Skeleton className="h-8 w-12" /> : eligibleCount}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-1">Иҷозат доранд</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-rose-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-110 transition-transform">
                 <UserX className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800">{isLoading ? <Skeleton className="h-8 w-12" /> : notEligibleCount}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 mt-1">Манъ шудаанд</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-primary/20 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform">
                 <Layers className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800">{isLoading ? <Skeleton className="h-8 w-12" /> : allRows.length}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-primary mt-1">Ҷамъи донишҷӯён</p>
              </div>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯ бо ном ё ID..."
                className="h-11 pl-10 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           <div className="h-6 w-px bg-slate-200 hidden sm:block" />
           <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-11 w-full sm:w-52 bg-white/60 border-none rounded-xl font-bold text-xs">
                 <SelectValue placeholder="Ҳама ҳолатҳо" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-2xl">
                 <SelectItem value="all" className="font-bold">Ҳама ҳолатҳо</SelectItem>
                 <SelectItem value="eligible">Танҳо иҷозатдор</SelectItem>
                 <SelectItem value="blocked">Танҳо манъшуда</SelectItem>
              </SelectContent>
           </Select>
        </div>

        {/* ── Data Table ────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm">Рӯйхати донишҷӯён ({filteredRows.length})</h3>
              <div className="flex items-center gap-2">
                 <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                 <span className="text-[10px] font-black uppercase tracking-tighter text-slate-400">Маълумоти ҷорӣ</span>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Донишҷӯ</th>
                       <th>ID-и донишҷӯ</th>
                       <th>Гурӯҳ ва Курс</th>
                       <th>Ҳолати шартнома</th>
                       <th>Иҷозат</th>
                       <th className="text-right">Амал</th>
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i}><td colSpan={6}><Skeleton className="h-14 w-full" /></td></tr>
                       ))
                    ) : filteredRows.length === 0 ? (
                       <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Донишҷӯён ёфт нашуданд</td></tr>
                    ) : (
                       filteredRows.map((row) => (
                          <tr key={row.id} className="group hover:bg-slate-50/50 transition-colors">
                             <td>
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 shrink-0">
                                      {(row.profile as any)?.avatar_url ? (
                                         <img src={(row.profile as any).avatar_url} alt="" className="w-full h-full object-cover" />
                                      ) : (
                                         <User className="h-5 w-5 text-slate-400" />
                                      )}
                                   </div>
                                   <div className="flex flex-col min-w-0">
                                      <span className="font-bold text-sm text-slate-800 truncate">
                                         {(row.profile as any)?.last_name} {(row.profile as any)?.first_name}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground italic font-medium">Донишҷӯ</span>
                                   </div>
                                </div>
                             </td>
                             <td>
                                <span className="font-mono text-xs text-slate-600 font-bold bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                                   {row.student_id_number}
                                </span>
                             </td>
                             <td>
                                <div className="flex flex-col">
                                   <span className="text-xs font-bold text-slate-700">{(row.group as any)?.name ?? "—"}</span>
                                   <span className="text-[10px] text-muted-foreground">{row.course}-ум курс</span>
                                </div>
                             </td>
                             <td>
                                {row.contract ? (
                                   <div className="flex items-center gap-2">
                                      <SmartBadge variant={row.contract.status === "active" ? "success" : "rose"} className="text-[8px] uppercase px-2">
                                         {row.contract.status === "active" ? "Фаъол" : "Манъ"}
                                      </SmartBadge>
                                      {row.contract.balance_amount > 0 && (
                                         <span className="text-[10px] font-black text-rose-500 tabular-nums">
                                            -{row.contract.balance_amount}
                                         </span>
                                      )}
                                   </div>
                                ) : (
                                   <SmartBadge variant="neutral" className="text-[8px] uppercase px-2">Шартнома нест</SmartBadge>
                                )}
                             </td>
                             <td>
                                <div className="flex items-center gap-1.5">
                                   {row.eligible ? (
                                      <div className="flex items-center gap-1.5 text-emerald-600 font-black text-[10px] uppercase tracking-tighter">
                                         <ShieldCheck className="h-3.5 w-3.5" />
                                         Иҷозат
                                      </div>
                                   ) : (
                                      <div className="flex items-center gap-1.5 text-rose-500 font-black text-[10px] uppercase tracking-tighter">
                                         <ShieldAlert className="h-3.5 w-3.5" />
                                         Манъ
                                      </div>
                                   )}
                                </div>
                             </td>
                             <td className="text-right">
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                   <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
                                </Button>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

        {/* ── Help Note ─────────────────────────────────────── */}
        <div className="p-6 bg-amber-50 rounded-[32px] border border-amber-100/50 flex gap-4">
           <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-amber-500 shadow-sm shrink-0">
              <Info className="h-6 w-6" />
           </div>
           <div>
              <h4 className="font-black text-sm text-amber-900 uppercase tracking-widest mb-1">Маълумот барои мудир</h4>
              <p className="text-xs text-amber-800/80 leading-relaxed font-medium">
                 Иҷозат ба имтиҳон ба таври автоматикӣ дар асоси ҳолати шартнома ва қарздории донишҷӯ муайян карда мешавад. 
                 Агар донишҷӯ дар рӯйхати "Манъ" бошад, ӯ наметавонад дар имтиҳонҳои сессия иштирок кунад.
              </p>
           </div>
        </div>

      </div>
    </div>
  );
}
