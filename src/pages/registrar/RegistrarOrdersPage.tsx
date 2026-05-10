import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { toast } from "sonner";
import { 
  FileText, CheckCircle, XCircle, FilePlus, Archive, Plus, 
  Search, Calendar, Filter, FileSignature, AlertCircle, Clock,
  RefreshCw, CheckCircle2, ChevronRight, Hash, Eye, GraduationCap, ShieldCheck
} from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SmartBadge } from "@/components/smart";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll: "Қабул",
  expel: "Ихроҷ",
  academic_leave: "Таътили академӣ",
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

const STATUS_VARIANT: Record<string, "neutral" | "info" | "success" | "violet" | "danger"> = {
  draft: "neutral",
  issued: "info",
  executed: "success",
  archived: "violet",
  rejected: "danger",
};

export default function RegistrarOrdersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");
  
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    student_id: "",
    order_type: "enroll",
    order_number: "",
    reason: "",
    order_date: new Date().toISOString().split("T")[0],
    effective_date: new Date().toISOString().split("T")[0],
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["registrar-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_orders")
        .select(`
          *,
          student:students!student_orders_student_id_fkey(
            id, user_id, student_id_number, course,
            group:groups(name),
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["reg-all-students-for-orders"],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, course, group:groups(name), profile:profiles(first_name, last_name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      return data ?? [];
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

  const submit = async () => {
    if (!form.student_id || !form.order_type || !form.order_number) {
      toast.error("Майдонҳои ҳатмиро пур кунед");
      return;
    }
    setCreating(true);
    try {
      const { error } = await supabase.from("student_orders").insert({
        student_id: form.student_id,
        order_type: form.order_type as any,
        order_number: form.order_number,
        reason: form.reason || null,
        status: "draft",
        order_date: form.order_date,
        effective_date: form.effective_date,
      } as any);
      if (error) throw error;
      toast.success("Фармон бомуваффақият сохта шуд");
      setOpen(false);
      setForm({ student_id: "", order_type: "enroll", order_number: "", reason: "", order_date: new Date().toISOString().split("T")[0], effective_date: new Date().toISOString().split("T")[0] });
      qc.invalidateQueries({ queryKey: ["registrar-orders"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreating(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchesSearch = o.order_number?.toLowerCase().includes(search.toLowerCase()) || 
                            o.student?.profile?.last_name?.toLowerCase().includes(search.toLowerCase()) ||
                            o.student?.profile?.first_name?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = filterStatus === "all" || o.status === filterStatus;
      const matchesType = filterType === "all" || o.order_type === filterType;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [orders, search, filterStatus, filterType]);

  const stats = {
    total: orders.length,
    draft: orders.filter(o => o.status === "draft").length,
    issued: orders.filter(o => o.status === "issued").length,
    executed: orders.filter(o => o.status === "executed").length,
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-violet-500/10 flex items-center justify-center text-violet-600 shadow-sm border border-violet-500/10"><FileSignature className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Фармонҳои таълимӣ</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <ShieldCheck className="h-3 w-3" /> Идоракунии фармонҳо ва қарорҳо
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm overflow-x-auto no-scrollbar max-w-full">
             <div className="relative group shrink-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input placeholder="Ҷустуҷӯи фармон..." className="h-10 pl-10 w-[200px] rounded-xl bg-white border-none text-xs font-bold shadow-none" value={search} onChange={(e) => setSearch(e.target.value)} />
             </div>

             <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="h-10 w-[140px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Намуд" /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                   <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳамаи намудҳо</SelectItem>
                   {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k} className="rounded-lg font-bold text-xs py-2.5">{v}</SelectItem>)}
                </SelectContent>
             </Select>

             <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-10 w-[140px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Ҳолат" /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                   <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳама ҳолатҳо</SelectItem>
                   {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k} className="rounded-lg font-bold text-xs py-2.5">{v}</SelectItem>)}
                </SelectContent>
             </Select>

             <Button onClick={() => setOpen(true)} className="h-10 px-6 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2 shrink-0 bg-violet-600 hover:bg-violet-700 text-white">
                <Plus className="h-4 w-4" /> Нав
             </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Ҳамагӣ", value: stats.total, icon: FileText, tone: "blue" },
             { label: "Лоиҳа", value: stats.draft, icon: Clock, tone: "amber" },
             { label: "Тасдиқшуда", value: stats.issued, icon: CheckCircle, tone: "violet" },
             { label: "Иҷрошуда", value: stats.executed, icon: CheckCircle2, tone: "emerald" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-primary/10 transition-all cursor-default group">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-emerald-500 shadow-emerald-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p></div>
             </div>
           ))}
        </div>

        {/* Orders List */}
        <div className="bg-white/40 backdrop-blur-xl border border-white rounded-[2.5rem] shadow-2xl shadow-slate-200/40 p-8">
           {isLoading ? (
             <div className="h-40 flex items-center justify-center"><RefreshCw className="h-8 w-8 text-slate-300 animate-spin" /></div>
           ) : filteredOrders.length === 0 ? (
             <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><FileText className="h-8 w-8" /></div>
                <p className="text-slate-400 font-bold italic">Фармонҳо ёфт нашуданд.</p>
             </div>
           ) : (
             <div className="space-y-3">
               {filteredOrders.map(o => (
                 <div key={o.id} className="p-4 rounded-2xl bg-white border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-lg transition-all">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[8px] font-black uppercase text-violet-400">№</span>
                          <span className="text-sm font-black tracking-tighter">{o.order_number || "---"}</span>
                       </div>
                       
                       <div>
                          <div className="flex items-center gap-2 mb-1">
                             <SmartBadge variant="neutral" className="text-[9px] font-black px-2 py-0.5 uppercase tracking-widest border border-slate-200/50 bg-white shadow-sm">
                                {ORDER_TYPE_LABEL[o.order_type] || o.order_type}
                             </SmartBadge>
                             <SmartBadge variant={STATUS_VARIANT[o.status] || "neutral"} className="text-[9px] font-black px-2 py-0.5 uppercase tracking-widest">
                                {STATUS_LABEL[o.status] || o.status}
                             </SmartBadge>
                          </div>
                          
                          <div className="flex items-center gap-2 text-slate-800">
                             <Avatar className="h-6 w-6 rounded-md">
                               <AvatarFallback className="bg-slate-100 text-[8px] font-black text-slate-400">{initials(o.student?.profile?.last_name, o.student?.profile?.first_name)}</AvatarFallback>
                             </Avatar>
                             <span className="text-sm font-black">{o.student?.profile?.last_name} {o.student?.profile?.first_name}</span>
                             <span className="text-xs text-slate-400 font-medium hidden sm:inline-block">({o.student?.student_id_number})</span>
                          </div>
                       </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                       <div className="hidden md:flex flex-col items-end">
                          <span className="text-[9px] uppercase tracking-widest text-slate-400">Санаи фармон</span>
                          <span className="flex items-center gap-1.5"><Calendar className="h-3 w-3" /> {o.order_date ? format(new Date(o.order_date), "dd.MM.yyyy") : "—"}</span>
                       </div>
                       
                       <div className="flex gap-2">
                          {o.status === "draft" && (
                            <>
                              <Button size="sm" onClick={() => updateStatus.mutate({ id: o.id, status: "issued" })} disabled={updateStatus.isPending} className="h-8 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-widest px-4">Тасдиқ</Button>
                              <Button size="sm" onClick={() => updateStatus.mutate({ id: o.id, status: "rejected" })} disabled={updateStatus.isPending} className="h-8 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-[10px] font-black uppercase tracking-widest px-4">Рад</Button>
                            </>
                          )}
                          {o.status === "issued" && (
                             <Button size="sm" onClick={() => updateStatus.mutate({ id: o.id, status: "executed" })} disabled={updateStatus.isPending} className="h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase tracking-widest px-4">Иҷро</Button>
                          )}
                       </div>
                    </div>
                 </div>
               ))}
             </div>
           )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
          <div className="p-10 bg-violet-500/5 border-b border-violet-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-violet-500 text-white flex items-center justify-center shadow-2xl shadow-violet-500/20 transform rotate-3"><FilePlus className="h-8 w-8" /></div>
            <DialogTitle className="text-lg font-black text-slate-900">Эҷоди фармони нав</DialogTitle>
          </div>
          
          <div className="p-8 space-y-5 bg-white">
             <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><GraduationCap className="h-3 w-3" /> Донишҷӯ</Label>
                <Select value={form.student_id} onValueChange={(v) => setForm({ ...form, student_id: v })}>
                  <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl max-h-64">
                    {students.map((s: any) => (
                      <SelectItem key={s.id} value={s.id} className="rounded-lg font-bold text-xs py-3">
                        {s.profile?.last_name} {s.profile?.first_name} ({s.student_id_number}) - Курси {s.course}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
             </div>

             <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                  <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Filter className="h-3 w-3" /> Намуд</Label>
                  <Select value={form.order_type} onValueChange={(v) => setForm({ ...form, order_type: v })}>
                    <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => (
                        <SelectItem key={k} value={k} className="rounded-lg font-bold text-xs py-3">{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
               </div>
               <div className="space-y-2">
                  <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Hash className="h-3 w-3" /> Рақами фармон</Label>
                  <Input value={form.order_number} onChange={(e) => setForm({ ...form, order_number: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" placeholder="№..." />
               </div>
             </div>

             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Calendar className="h-3 w-3" /> Санаи барориш</Label>
                   <Input type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" />
                </div>
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Calendar className="h-3 w-3" /> Санаи эътибор</Label>
                   <Input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" />
                </div>
             </div>

             <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><AlertCircle className="h-3 w-3" /> Асос / Сабаб</Label>
                <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="min-h-[100px] rounded-xl bg-slate-50 border-none font-bold text-xs resize-none" placeholder="Масалан: Аризаи донишҷӯ..." />
             </div>
          </div>
          
          <div className="p-8 border-t border-slate-50 bg-slate-50/50 flex items-center gap-3">
             <Button variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400 bg-white shadow-sm border border-slate-100">Бекор</Button>
             <Button onClick={submit} disabled={creating} className="h-12 flex-1 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest bg-violet-600 hover:bg-violet-700 text-white">
                {creating ? "Дар ҳоли сабт..." : "Захира ва сохтан"}
             </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
