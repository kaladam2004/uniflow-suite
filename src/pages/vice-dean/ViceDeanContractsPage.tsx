import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Wallet, CheckCircle2, AlertCircle, Clock, 
  Search, RefreshCw, FileCheck, 
  XCircle, Inbox, TrendingUp, FileText,
  Check, X, LayoutGrid, ShieldCheck,
  History, CalendarDays
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// --- Local Stable Components ---
const LocalStatCard = ({ label, value, icon: Icon, tone }: any) => (
  <div className="bg-white border border-slate-100 shadow-sm rounded-[24px] p-6 flex items-start justify-between">
    <div className="space-y-2">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <h3 className="text-2xl font-black text-slate-900 tracking-tight">{value}</h3>
    </div>
    <div className={cn(
      "p-3 rounded-2xl shadow-inner",
      tone === "indigo" ? "bg-indigo-50 text-indigo-600" :
      tone === "success" ? "bg-emerald-50 text-emerald-600" :
      tone === "amber" ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
    )}>
      <Icon className="h-5 w-5" />
    </div>
  </div>
);

const STATUS_VARIANT: Record<string, string> = {
  verified: "bg-emerald-50 text-emerald-600 border-emerald-100",
  paid: "bg-emerald-50 text-emerald-600 border-emerald-100",
  submitted: "bg-amber-50 text-amber-600 border-amber-100",
  rejected: "bg-rose-50 text-rose-600 border-rose-100",
  pending: "bg-blue-50 text-blue-600 border-blue-100",
  not_submitted: "bg-slate-50 text-slate-400 border-slate-100",
};

const STATUS_LABELS: Record<string, string> = {
  verified: "Тасдиқшуда",
  paid: "Пардохтшуда",
  submitted: "Дар интизорӣ",
  rejected: "Радшуда",
  pending: "Баррасӣ",
  not_submitted: "Лоиҳа",
};

export default function ViceDeanContractsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const deanRole = roles.find((r) => r.role === "vice_dean" || r.role === "dean");
  const facultyId = deanRole?.faculty_id;
  
  const [activeTab, setActiveTab] = useState("pending-contracts");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // 1. All Contracts Query
  const { data: allContracts = [], isLoading: loadingAll } = useQuery({
    queryKey: ["vd-contracts-all", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select(`
          id, amount, paid_amount, balance_amount, status, contract_number, file_url, created_at, updated_at,
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          )
        `)
        .eq("student.faculty_id", facultyId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as any[];
    },
  });

  // 2. Pending Ratings Query
  const { data: pendingRatings = [], isLoading: loadingRatings } = useQuery({
    queryKey: ["vd-approvals-ratings", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select(`
          id, score, kind, created_at,
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          ),
          subject:subjects(name_tg)
        `)
        .eq("student.faculty_id", facultyId!)
        .eq("is_locked", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as any[];
    },
  });

  // 3. Mutations
  const updateContractStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("student_contracts").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["vd-contracts-all"] });
      toast.success(vars.status === "verified" ? "Шартнома тасдиқ шуд" : "Шартнома рад шуд");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const approveRating = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ratings").update({ is_locked: true, locked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vd-approvals-ratings"] });
      toast.success("Рейтинг тасдиқ шуд");
    },
    onError: (err: any) => toast.error(err.message),
  });

  // 4. Memos
  const filteredContracts = useMemo(() => {
    return allContracts.filter(c => {
      const matchesSearch = `${c.student?.profile?.first_name} ${c.student?.profile?.last_name} ${c.contract_number}`
        .toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [allContracts, search, statusFilter]);

  const pendingContracts = useMemo(() => {
    return allContracts.filter(c => c.status === "submitted" || c.status === "pending");
  }, [allContracts]);

  const historyContracts = useMemo(() => {
    return allContracts.filter(c => c.status === "verified" || c.status === "rejected" || c.status === "paid");
  }, [allContracts]);

  const stats = useMemo(() => ({
    total: allContracts.length,
    pending: pendingContracts.length + pendingRatings.length,
    verified: allContracts.filter(c => c.status === "verified" || c.status === "paid").length,
    rejected: allContracts.filter(c => c.status === "rejected").length,
  }), [allContracts, pendingContracts, pendingRatings]);

  if (!facultyId) return null;

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-500">
             <div className="w-10 h-[2px] bg-indigo-500" /> Academic Finance Hub
          </div>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Шартномаҳо</h1>
          <p className="text-slate-400 font-medium text-lg max-w-2xl">
            Маркази ягонаи назорати молиявӣ ва тасдиқи ҳуҷҷатҳои академӣ.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
          <TabsList className="bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-xl h-14 overflow-x-auto no-scrollbar">
            <TabsTrigger value="pending-contracts" className="rounded-xl px-4 font-black text-xs uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all whitespace-nowrap">
              Барои тасдиқ ({pendingContracts.length})
            </TabsTrigger>
            <TabsTrigger value="all-contracts" className="rounded-xl px-4 font-black text-xs uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all whitespace-nowrap">
              Ҳама ({allContracts.length})
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-xl px-4 font-black text-xs uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all whitespace-nowrap">
              Таърих ({historyContracts.length})
            </TabsTrigger>
            <TabsTrigger value="ratings" className="rounded-xl px-4 font-black text-xs uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all whitespace-nowrap">
              Рейтингҳо ({pendingRatings.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <LocalStatCard label="Ҳамагӣ" value={stats.total} icon={LayoutGrid} tone="indigo" />
        <LocalStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" />
        <LocalStatCard label="Тасдиқшуда" value={stats.verified} icon={ShieldCheck} tone="success" />
        <LocalStatCard label="Радшуда" value={stats.rejected} icon={XCircle} tone="rose" />
      </div>

      <Tabs value={activeTab} className="w-full">
        <TabsContent value="pending-contracts" className="m-0 animate-in slide-in-from-bottom-4 duration-500">
           <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] overflow-hidden">
             <div className="p-6 bg-white/40 border-b border-slate-100 flex items-center gap-4">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-inner"><Inbox className="h-5 w-5" /></div>
                <div>
                   <h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Интизори тасдиқ</h3>
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Action Required</p>
                </div>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-left border-collapse">
                 <thead>
                   <tr className="bg-slate-50/50">
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Донишҷӯ</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">№ Шартнома</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Маблағ</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right">Амал</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100/50">
                   {loadingAll ? Array.from({ length: 3 }).map((_, i) => (
                     <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                   )) : pendingContracts.map((r) => (
                     <tr key={r.id} className="hover:bg-white/80 transition-all">
                       <td className="p-5">
                          <div className="flex flex-col py-1">
                            <span className="font-black text-slate-800 text-[15px]">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Гурӯҳи {r.student?.group?.name}</span>
                          </div>
                       </td>
                       <td className="p-5 text-center font-bold text-slate-700 text-xs">{r.contract_number || "—"}</td>
                       <td className="p-5 text-center font-black text-slate-900 text-xs tabular-nums">{Number(r.amount).toLocaleString()} TJS</td>
                       <td className="p-5 text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" className="h-9 px-4 rounded-xl font-black text-[10px] uppercase bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200" onClick={() => updateContractStatus.mutate({ id: r.id, status: "verified" })} disabled={updateContractStatus.isPending}>
                              Тасдиқ
                            </Button>
                            <Button size="sm" variant="ghost" className="h-9 px-4 rounded-xl font-black text-[10px] uppercase text-rose-600 hover:bg-rose-50" onClick={() => updateContractStatus.mutate({ id: r.id, status: "rejected" })} disabled={updateContractStatus.isPending}>
                              Рад
                            </Button>
                          </div>
                       </td>
                     </tr>
                   ))}
                   {!loadingAll && pendingContracts.length === 0 && (
                     <tr><td colSpan={4} className="p-10 text-center font-bold text-slate-300 uppercase tracking-widest">Ягон шартнома барои тасдиқ нест</td></tr>
                   )}
                 </tbody>
               </table>
             </div>
           </div>
        </TabsContent>

        <TabsContent value="all-contracts" className="m-0 animate-in slide-in-from-bottom-4 duration-500">
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/60 backdrop-blur-md p-3 rounded-[28px] border border-white shadow-sm">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input placeholder="Ҷустуҷӯ бо номи донишҷӯ ё рақами шартнома..." className="h-12 pl-11 bg-white/80 border-none rounded-2xl font-bold" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-12 w-48 bg-white/80 border-none rounded-2xl font-bold text-xs uppercase tracking-widest">
                  <SelectValue placeholder="Ҳолат" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-none shadow-2xl">
                  <SelectItem value="all" className="font-bold">Ҳама</SelectItem>
                  {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v} className="font-bold text-xs">{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] overflow-hidden">
               <div className="p-6 bg-white/40 border-b border-slate-100 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner"><LayoutGrid className="h-5 w-5" /></div>
                  <div>
                     <h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Рӯйхати умумии шартномаҳо</h3>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Management View</p>
                  </div>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                   <thead>
                     <tr className="bg-slate-50/50">
                       <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Донишҷӯ</th>
                       <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Маблағ</th>
                       <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Бақия</th>
                       <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right">Ҳолат</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100/50">
                     {loadingAll ? Array.from({ length: 5 }).map((_, i) => (
                       <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                     )) : filteredContracts.map((r) => (
                       <tr key={r.id} className="hover:bg-white/80 transition-all">
                         <td className="p-5">
                            <div className="flex flex-col py-1">
                              <span className="font-black text-slate-800 text-[15px]">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</span>
                              <span className="text-[10px] font-bold text-slate-400 uppercase">№ {r.contract_number || "—"}</span>
                            </div>
                         </td>
                         <td className="p-5 text-center font-black text-slate-900 text-xs tabular-nums">{Number(r.amount).toLocaleString()} TJS</td>
                         <td className="p-5 text-center font-black text-xs tabular-nums">
                            <span className={cn(Number(r.balance_amount) > 0 ? "text-rose-600" : "text-emerald-600")}>
                               {Number(r.balance_amount).toLocaleString()}
                            </span>
                         </td>
                         <td className="p-5 text-right">
                            <div className={cn("inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border", STATUS_VARIANT[r.status] || "bg-slate-50 text-slate-400 border-slate-100")}>
                               {STATUS_LABELS[r.status] || r.status}
                            </div>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="m-0 animate-in slide-in-from-bottom-4 duration-500">
           <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] overflow-hidden">
             <div className="p-6 bg-white/40 border-b border-slate-100 flex items-center gap-4">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner"><History className="h-5 w-5" /></div>
                <div>
                   <h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Таърихи қарорҳо</h3>
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Decision Archive</p>
                </div>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-left border-collapse">
                 <thead>
                   <tr className="bg-slate-50/50">
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Сана</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Донишҷӯ</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">№ Шартнома</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right">Қарор</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100/50">
                   {loadingAll ? Array.from({ length: 5 }).map((_, i) => (
                     <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                   )) : historyContracts.map((r) => (
                     <tr key={r.id} className="hover:bg-white/80 transition-all group">
                       <td className="p-5">
                          <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors"><CalendarDays className="h-4 w-4" /></div>
                             <span className="text-[11px] font-bold text-slate-500 tabular-nums">{r.updated_at ? new Date(r.updated_at).toLocaleDateString("tg-TJ") : "—"}</span>
                          </div>
                       </td>
                       <td className="p-5 font-black text-slate-800 text-[14px]">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</td>
                       <td className="p-5 text-center font-bold text-slate-500 text-xs">{r.contract_number || "—"}</td>
                       <td className="p-5 text-right">
                          <div className={cn("inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border", STATUS_VARIANT[r.status] || "bg-slate-50 text-slate-400 border-slate-100")}>
                             {STATUS_LABELS[r.status] || r.status}
                          </div>
                       </td>
                     </tr>
                   ))}
                   {!loadingAll && historyContracts.length === 0 && (
                     <tr><td colSpan={4} className="p-10 text-center font-bold text-slate-300 uppercase tracking-widest">Таърихи қарорҳо холӣ аст</td></tr>
                   )}
                 </tbody>
               </table>
             </div>
           </div>
        </TabsContent>

        <TabsContent value="ratings" className="m-0 animate-in slide-in-from-bottom-4 duration-500">
           <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] overflow-hidden">
             <div className="p-6 bg-white/40 border-b border-slate-100 flex items-center gap-4">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner"><TrendingUp className="h-5 w-5" /></div>
                <div>
                   <h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Рейтингҳои интизорӣ</h3>
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Academic Verification</p>
                </div>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-left border-collapse">
                 <thead>
                   <tr className="bg-slate-50/50">
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Донишҷӯ</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Фан</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Хол</th>
                     <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right">Амал</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100/50">
                   {loadingRatings ? Array.from({ length: 3 }).map((_, i) => (
                     <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                   )) : pendingRatings.map((r) => (
                     <tr key={r.id} className="hover:bg-white/80 transition-all">
                       <td className="p-5">
                          <div className="flex flex-col py-1">
                            <span className="font-black text-slate-800 text-[15px]">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Гурӯҳи {r.student?.group?.name}</span>
                          </div>
                       </td>
                       <td className="p-5 font-bold text-slate-700 text-sm">{r.subject?.name_tg}</td>
                       <td className="p-5 text-center font-black text-slate-900 text-xs tabular-nums">{r.score}</td>
                       <td className="p-5 text-right">
                          <Button size="sm" className="h-9 px-6 rounded-xl font-black text-[10px] uppercase bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200" onClick={() => approveRating.mutate(r.id)} disabled={approveRating.isPending}>
                            Тасдиқ
                          </Button>
                       </td>
                     </tr>
                   ))}
                   {!loadingRatings && pendingRatings.length === 0 && (
                     <tr><td colSpan={4} className="p-10 text-center font-bold text-slate-300 uppercase tracking-widest">Ягон рейтинг барои тасдиқ нест</td></tr>
                   )}
                 </tbody>
               </table>
             </div>
           </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
