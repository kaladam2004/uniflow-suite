import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Wallet, CheckCircle2, AlertCircle, Clock, Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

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
  
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["dean-contracts", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      // Use students as the base to ensure we only get faculty students' contracts
      const { data, error } = await supabase
        .from("student_contracts")
        .select(`
          id, amount, paid_amount, balance_amount, status, contract_number,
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

  const filteredContracts = useMemo(() => {
    return contracts.filter(c => {
      const matchesSearch = `${c.student?.profile?.first_name} ${c.student?.profile?.last_name} ${c.contract_number}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [contracts, search, statusFilter]);

  const stats = useMemo(() => ({
    total: contracts.length,
    paid: contracts.filter(c => c.status === "paid" || c.status === "verified").length,
    debt: contracts.filter(c => Number(c.balance_amount) > 0).length,
    pending: contracts.filter(c => c.status === "submitted" || c.status === "pending").length,
  }), [contracts]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-inner">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Шартномаҳои факултет</h1>
            <p className="text-sm text-slate-400 font-medium mt-1 uppercase tracking-widest">Financial Oversight</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-2xl border border-emerald-100/50">
           <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
           <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">LIVE DATA SYNC</span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Wallet} tone="blue" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Пардохтшуда" value={stats.paid} icon={CheckCircle2} tone="green" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Бақияи пардохт" value={stats.debt} icon={AlertCircle} tone="rose" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
      </div>

      <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Ҷустуҷӯ бо номи донишҷӯ ё рақами шартнома..."
            className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="flex items-center gap-3 w-full lg:w-auto">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
              <SelectValue placeholder="Ҳолати шартнома" />
            </SelectTrigger>
            <SelectContent className="rounded-xl shadow-2xl">
              <SelectItem value="all" className="font-bold">Ҳама ҳолатҳо</SelectItem>
              {Object.entries(STATUS_LABELS).map(([val, lbl]) => (
                <SelectItem key={val} value={val} className="font-bold text-xs">{lbl}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <SmartCard 
        title="Рӯйхати муфассали шартномаҳо" 
        number="01" 
        tone="violet"
        className="premium-shadow border-none overflow-hidden"
      >
        <div className="p-2">
          <SmartTable
            rows={filteredContracts}
            rowKey={(r) => r.id}
            emptyMessage={isLoading ? "Дар ҳоли боргузорӣ…" : "Шартнома ёфт нашуд"}
            columns={[
              { 
                key: "name", 
                header: "Донишҷӯ ва № Шартнома", 
                render: (r) => (
                  <div className="flex flex-col py-1">
                    <span className="font-black text-slate-800 text-sm tracking-tight">
                      {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase mt-1">
                      Шартнома № {r.contract_number || "—"}
                    </span>
                  </div>
                ) 
              },
              { 
                key: "group", 
                header: "Гурӯҳ", 
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary/40" />
                    <span className="text-xs font-bold text-slate-600">{r.student?.group?.name ?? "—"}</span>
                  </div>
                ), 
                width: "140px" 
              },
              { 
                key: "amt", 
                header: "Маблағи умумӣ", 
                numeric: true, 
                width: "130px",
                render: (r) => (
                  <div className="flex flex-col items-end">
                    <span className="font-black text-slate-900 text-xs tabular-nums">{Number(r.amount).toLocaleString()}</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Сарборӣ</span>
                  </div>
                ) 
              },
              { 
                key: "paid", 
                header: "Пардохтшуда", 
                numeric: true, 
                width: "130px",
                render: (r) => (
                  <div className="flex flex-col items-end">
                    <span className="font-black text-emerald-600 text-xs tabular-nums">{Number(r.paid_amount).toLocaleString()}</span>
                    <span className="text-[9px] font-bold text-emerald-500/60 uppercase tracking-tighter">Транзаксия</span>
                  </div>
                ) 
              },
              { 
                key: "bal", 
                header: "Бақияи пардохт", 
                numeric: true, 
                width: "130px",
                render: (r) => (
                  <div className="flex flex-col items-end">
                    <span className={cn(
                      "font-black text-xs tabular-nums",
                      Number(r.balance_amount) > 0 ? "text-rose-600" : "text-slate-300"
                    )}>
                      {Number(r.balance_amount).toLocaleString()}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Қарз</span>
                  </div>
                ) 
              },
              {
                key: "status",
                header: "Ҳолат",
                width: "130px",
                render: (r) => (
                  <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"} className="text-[9px] font-black uppercase tracking-widest py-1 px-3 w-full justify-center">
                    {STATUS_LABELS[r.status] ?? r.status}
                  </SmartBadge>
                ),
              },
            ]}
          />
        </div>
      </SmartCard>
    </div>
  );
}
