import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  ShieldCheck, UserX, AlertCircle, FileCheck, CheckCircle2, Plus, Search, 
  ArrowUpRight, ChevronRight, Zap, Target, History, Star, Activity, 
  Download, Filter, MoreHorizontal, FileText, Trash2, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/smart";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll:         "Қабул",
  expel:          "Ихроҷ",
  academic_leave: "Таътил академӣ",
  reinstate:      "Барқарорсозӣ",
  transfer:       "Интиқол",
};

const STATUS_LABEL: Record<string, string> = {
  draft:    "Лоиҳа",
  issued:   "Тасдиқ интизор",
  executed: "Иҷро шуд",
  archived: "Бекор/Архив шуд",
};

export default function RectorOrdersPage() {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const { confirm, dialog } = useConfirm();
  const canCreate = ["super_admin", "rector"].includes(((profile as any)?.role) || "");

  const [statusFilter, setStatusFilter] = useState<"all" | "issued" | "executed">("issued");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [form, setForm] = useState({
    order_type: "expel" as string,
    order_number: "",
    order_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["rector-orders-premium", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("student_orders")
        .select(`
          id, order_number, order_type, status, reason, order_date, created_at,
          student:students!student_orders_student_id_fkey(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .order("created_at", { ascending: false });
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: studentResults = [] } = useQuery({
    queryKey: ["rector-student-search-premium", studentSearch],
    enabled: studentSearch.trim().length >= 2,
    queryFn: async () => {
      const q = studentSearch.trim();
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .is("deleted_at", null)
        .or(`student_id_number.ilike.%${q}%`)
        .limit(10);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const finalizeOrder = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_orders").update({ status: "executed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders-premium"] });
      toast.success("Фармон иҷро шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const cancelOrder = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_orders").update({ status: "archived" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders-premium"] });
      toast.success("Фармон бекор шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const createOrder = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) throw new Error("Донишҷӯ интихоб кунед");
      if (!form.order_number.trim()) throw new Error("Рақами фармон ҳатмист");
      if (!form.reason.trim()) throw new Error("Сабаб ҳатмист");
      const { error } = await supabase.from("student_orders").insert({
        student_id:   selectedStudent.id,
        order_type:   form.order_type,
        order_number: form.order_number.trim(),
        order_date:   form.order_date || null,
        reason:       form.reason.trim(),
        status:       "issued",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders-premium"] });
      setCreateOpen(false);
      setSelectedStudent(null);
      setStudentSearch("");
      setForm({ order_type: "expel", order_number: "", order_date: new Date().toISOString().slice(0, 10), reason: "" });
      toast.success("Фармон сохта шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o: any) =>
        `${o.student?.profile?.last_name ?? ""} ${o.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        (o.order_number ?? "").toLowerCase().includes(q) ||
        (o.student?.student_id_number ?? "").toLowerCase().includes(q)
    );
  }, [orders, search]);

  const stats = {
    issued:   orders.filter((o: any) => o.status === "issued").length,
    expel:    orders.filter((o: any) => o.order_type === "expel").length,
    academic: orders.filter((o: any) => o.order_type === "academic_leave").length,
  };

  const mainStats = [
    { label: "ТАСДИҚ ИНТИЗОР", value: stats.issued, icon: FileCheck, color: "blue", sub: "Pending Approval" },
    { label: "ИХРОҶ (УМУМ)", value: stats.expel, icon: UserX, color: "rose", sub: "Expulsion Orders" },
    { label: "ТАЪТИЛИ АКАДЕМӢ", value: stats.academic, icon: AlertCircle, color: "amber", sub: "Academic Leave" },
    { label: "ҲАМАГИ ФАРМОНҲО", value: orders.length, icon: FileText, color: "violet", sub: "Total Records" },
  ];

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Sleek Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Official Directives Hub</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Фармонҳо</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Rector's Orders</span>
                 <span className="truncate max-w-[400px]">Идоракунии фармонҳои донишҷӯён</span>
              </div>
           </div>

           <div className="flex items-center gap-4">
              {/* Read-only view */}
           </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {mainStats.map((s, i) => (
             <PremiumCard key={s.label} className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                      s.color === "amber" ? "bg-amber-50 text-amber-600 shadow-amber-100" :
                      "bg-rose-50 text-rose-600 shadow-rose-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {isLoading ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
           ))}
        </div>

        {/* ── Orders Table ────────────────────────────────────────── */}
        <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
           <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">Рӯйхати фармонҳо</h3>
              </div>
              
              <div className="flex items-center gap-3">
                 <div className="relative group">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                       placeholder="Ҷустуҷӯ..."
                       className="h-11 pl-10 w-[240px] rounded-xl bg-white border border-slate-100 font-bold text-xs"
                       value={search}
                       onChange={(e) => setSearch(e.target.value)}
                    />
                 </div>
                 <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                    <SelectTrigger className="h-11 w-44 rounded-xl bg-white border-slate-100 font-black text-[10px] uppercase tracking-widest">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                       <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
                       <SelectItem value="issued">Тасдиқ интизор</SelectItem>
                       <SelectItem value="executed">Иҷро шуда</SelectItem>
                    </SelectContent>
                 </Select>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="w-full">
                 <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                       <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">№ Фармон</th>
                       <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Донишҷӯ</th>
                       <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Намуд</th>
                       <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Ҳолат</th>
                       <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Сана</th>
                       <th className="px-8 py-5 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Амал</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {isLoading ? (
                       Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i}><td colSpan={6} className="px-8 py-6"><Skeleton className="h-12 w-full rounded-2xl" /></td></tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={6} className="py-24 text-center text-slate-300 font-bold uppercase text-xs tracking-widest">No orders found</td></tr>
                    ) : (
                       filtered.map((r) => (
                          <tr key={r.id} className="group hover:bg-slate-50 transition-all duration-300">
                             <td className="px-8 py-6">
                                <span className="font-black text-xs text-primary bg-primary/5 px-2 py-1 rounded-md">{r.order_number || "—"}</span>
                             </td>
                             <td className="px-8 py-6">
                                <div className="flex flex-col">
                                   <p className="font-bold text-slate-900 group-hover:text-primary transition-colors">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{r.student?.student_id_number}</p>
                                </div>
                             </td>
                             <td className="px-8 py-6">
                                <Badge className={cn(
                                   "border-none font-black text-[9px] tracking-widest uppercase px-3 py-1",
                                   r.order_type === "expel" ? "bg-rose-50 text-rose-600" : 
                                   r.order_type === "reinstate" ? "bg-emerald-50 text-emerald-600" : 
                                   "bg-blue-50 text-blue-600"
                                )}>
                                   {ORDER_TYPE_LABEL[r.order_type] || r.order_type}
                                </Badge>
                             </td>
                             <td className="px-8 py-6">
                                <Badge className={cn(
                                   "border-none font-black text-[9px] tracking-widest uppercase px-3 py-1",
                                   r.status === "executed" ? "bg-emerald-50 text-emerald-600" : 
                                   r.status === "archived" ? "bg-slate-100 text-slate-400" : 
                                   "bg-amber-50 text-amber-600"
                                )}>
                                   {STATUS_LABEL[r.status] || r.status}
                                </Badge>
                             </td>
                             <td className="px-8 py-6">
                                <span className="text-xs font-bold text-slate-500">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>
                             </td>
                             <td className="px-8 py-6 text-right">
                                <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-300">
                                   <MoreHorizontal className="h-5 w-5" />
                                </Button>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </PremiumCard>

      </div>

      {/* ── CREATE ORDER DIALOG ─────────────────────────────────────── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl">
          <div className="p-10 bg-slate-900 text-white flex items-center justify-between">
             <div className="space-y-1">
                <DialogTitle className="text-2xl font-black tracking-tight">Фармони нав</DialogTitle>
                <p className="text-white/50 text-[10px] font-black uppercase tracking-widest">New Academic Directive</p>
             </div>
             <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center shadow-xl shadow-primary/20 transform rotate-3">
                <FileText className="h-7 w-7 text-white" />
             </div>
          </div>
          
          <div className="p-10 space-y-6 bg-white">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-slate-400 ml-1.5">Донишҷӯ *</Label>
              <div className="relative">
                 <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                 <Input
                    placeholder="Шумораи ID-ро ворид кунед..."
                    className="h-14 pl-12 rounded-2xl bg-slate-50 border-none font-bold text-sm focus:ring-2 focus:ring-primary/20 transition-all"
                    value={studentSearch}
                    onChange={(e) => { setStudentSearch(e.target.value); setSelectedStudent(null); }}
                 />
              </div>
              
              {studentResults.length > 0 && !selectedStudent && (
                <div className="absolute z-50 left-10 right-10 mt-1 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden divide-y divide-slate-50 max-h-48 overflow-y-auto">
                  {studentResults.map((s: any) => (
                    <button
                      key={s.id}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between"
                      onClick={() => {
                        setSelectedStudent(s);
                        setStudentSearch(`${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} (${s.student_id_number})`);
                      }}
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{s.profile?.last_name} {s.profile?.first_name}</p>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.student_id_number}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-200" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-slate-400 ml-1.5">Намуд *</Label>
                <Select value={form.order_type} onValueChange={(v) => setForm((p) => ({ ...p, order_type: v }))}>
                  <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none font-bold text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-slate-400 ml-1.5">Рақам *</Label>
                <Input
                  className="h-14 rounded-2xl bg-slate-50 border-none font-bold text-sm"
                  value={form.order_number}
                  onChange={(e) => setForm((p) => ({ ...p, order_number: e.target.value }))}
                  placeholder="Ф-2026/45"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-slate-400 ml-1.5">Сабаб *</Label>
              <Textarea
                className="rounded-2xl bg-slate-50 border-none font-medium text-sm p-5 min-h-[100px] resize-none focus:ring-2 focus:ring-primary/20 transition-all"
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Сабаби асосноки фармонро ворид кунед..."
              />
            </div>
          </div>

          <DialogFooter className="p-10 bg-slate-50 border-t border-slate-100 flex items-center gap-4">
            <Button variant="ghost" onClick={() => setCreateOpen(false)} className="h-14 px-8 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-400">Бекор кардан</Button>
            <Button
              onClick={() => createOrder.mutate()}
              disabled={createOrder.isPending || !selectedStudent || !form.order_number.trim() || !form.reason.trim()}
              className="h-14 flex-1 rounded-2xl premium-shadow font-black text-[11px] uppercase tracking-widest gap-3"
            >
              {createOrder.isPending ? <Activity className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              САБТ ВА ТАСДИҚ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
