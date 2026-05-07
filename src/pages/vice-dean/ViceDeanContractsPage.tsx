import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Wallet, CheckCircle2, AlertCircle, Clock, Search, Filter, Printer, FileCheck, XCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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

export default function ViceDeanContractsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;
  
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["vd-contracts", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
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

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("student_contracts")
        .update({ status: status as any })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vd-contracts"] });
      toast.success("Ҳолати шартнома навсозӣ шуд");
    },
    onError: (err: any) => toast.error(err.message),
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
    pending: contracts.filter(c => c.status === "submitted" || c.status === "pending").length,
    verified: contracts.filter(c => c.status === "verified" || c.status === "paid").length,
    rejected: contracts.filter(c => c.status === "rejected").length,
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
        <div className="flex bg-white/40 backdrop-blur-md p-1 rounded-xl border border-white/40 shadow-sm">
          <Button variant="ghost" size="sm" className="font-black text-[10px] gap-2">
            <Printer className="h-3.5 w-3.5" /> ГУЗОРИШ
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Wallet} tone="blue" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Интизорӣ" value={stats.pending} icon={Clock} tone="amber" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Тасдиқшуда" value={stats.verified} icon={FileCheck} tone="green" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartStatCard label="Радшуда" value={stats.rejected} icon={XCircle} tone="rose" className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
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
                header: "Маблағ", 
                numeric: true, 
                width: "120px",
                render: (r) => (
                  <div className="flex flex-col items-end">
                    <span className="font-black text-slate-900 text-xs tabular-nums">{Number(r.amount).toLocaleString()}</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Умумӣ</span>
                  </div>
                ) 
              },
              { 
                key: "bal", 
                header: "Бақия", 
                numeric: true, 
                width: "120px",
                render: (r) => (
                  <div className="flex flex-col items-end">
                    <span className={cn(
                      "font-black text-xs tabular-nums",
                      Number(r.balance_amount) > 0 ? "text-rose-600" : "text-emerald-600"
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
              {
                key: "action",
                header: "Амалҳо",
                width: "160px",
                render: (r) => (r.status === "submitted" || r.status === "pending") ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-8 px-3 text-[10px] uppercase font-black rounded-lg premium-shadow"
                      onClick={() => updateStatus.mutate({ id: r.id, status: "verified" })}
                      disabled={updateStatus.isPending}
                    >
                      Тасдиқ
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-[10px] uppercase font-black rounded-lg border-rose-200 text-rose-500 hover:bg-rose-50"
                      onClick={() => updateStatus.mutate({ id: r.id, status: "rejected" })}
                      disabled={updateStatus.isPending}
                    >
                      Рад
                    </Button>
                  </div>
                ) : null,
              },
            ]}
          />
        </div>
      </SmartCard>
    </div>
  );
}
