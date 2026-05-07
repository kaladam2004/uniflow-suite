import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  ClipboardCheck, Search, Filter, 
  CheckCircle2, XCircle, Clock, 
  User, Receipt, ShieldCheck,
  AlertCircle, Download, ExternalLink,
  Info, ArrowRight, Sparkles, LayoutGrid,
  List
} from "lucide-react";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";

interface ContractApproval {
  id: string;
  studentName: string;
  groupName: string;
  amount: number;
  paidAmount: number;
  status: string;
  submittedAt: string | null;
  fileUrl?: string;
}

export default function DeanApprovalsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  
  const [contracts, setContracts] = useState<ContractApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [todayApproved, setTodayApproved] = useState(0);
  const [todayRejected, setTodayRejected] = useState(0);

  const loadApprovals = async () => {
    if (!facultyId) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("student_contracts")
        .select("id, amount, paid_amount, status, created_at, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("student.faculty_id", facultyId)
        .eq("status", "submitted")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading contracts:", error);
        setContracts([]);
      } else {
        setContracts(
          (data ?? []).map((c: any) => ({
            id: c.id,
            studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
            groupName: c.student?.group?.name ?? "—",
            amount: Number(c.amount) || 0,
            paidAmount: Number(c.paid_amount) || 0,
            status: c.status,
            submittedAt: c.created_at,
          }))
        );
      }

      // Fetch today's stats - non-blocking and safe
      try {
        const today = new Date();
        today.setHours(0,0,0,0);
        const todayStr = today.toISOString();

        const [{ count: appCount }, { count: rejCount }] = await Promise.all([
          supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true })
            .eq("students.faculty_id", facultyId).eq("status", "verified").gte("updated_at", todayStr),
          supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true })
            .eq("students.faculty_id", facultyId).eq("status", "rejected").gte("updated_at", todayStr)
        ]);

        setTodayApproved(appCount ?? 0);
        setTodayRejected(rejCount ?? 0);
      } catch (statsErr) {
        console.error("Error loading today stats:", statsErr);
      }
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузории тасдиқҳо");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApprovals();
  }, [facultyId]);

  const handleDecide = async (id: string, status: "verified" | "rejected") => {
    try {
      const { error } = await supabase
        .from("student_contracts")
        .update({ status })
        .eq("id", id);
      
      if (error) throw error;
      
      toast.success(status === "verified" ? "Дархост тасдиқ шуд" : "Дархост рад карда шуд");
      void loadApprovals();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const filteredContracts = useMemo(() => {
    return contracts.filter(c => 
      c.studentName.toLowerCase().includes(search.toLowerCase()) ||
      c.groupName.toLowerCase().includes(search.toLowerCase())
    );
  }, [contracts, search]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1 text-primary" />
              Маркази тасдиқҳо
            </div>
            <h1 className="premium-h1">Тасдиқҳои интизорӣ</h1>
            <p className="premium-subtitle">Баррасии дархостҳои донишҷӯён барои тасдиқи шартнома ва ҳуҷҷатҳо.</p>
          </div>

          <div className="flex items-center gap-3">
             <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                <Button 
                   variant={viewMode === "grid" ? "default" : "ghost"} 
                   size="icon" 
                   onClick={() => setViewMode("grid")}
                   className={cn("h-9 w-9 rounded-lg", viewMode === "grid" && "premium-shadow")}
                >
                   <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button 
                   variant={viewMode === "list" ? "default" : "ghost"} 
                   size="icon" 
                   onClick={() => setViewMode("list")}
                   className={cn("h-9 w-9 rounded-lg", viewMode === "list" && "premium-shadow")}
                >
                   <List className="h-4 w-4" />
                </Button>
             </div>
             <Button variant="outline" onClick={loadApprovals} className="h-11 px-6 rounded-xl border-slate-200 font-black text-[10px] uppercase tracking-widest gap-2">
                Навсозӣ
             </Button>
          </div>
        </div>

        {/* ── Stats Summary ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="premium-card p-6 flex items-center gap-5 bg-primary/5 border-primary/10">
              <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                 <ClipboardCheck className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : contracts.length}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-primary mt-1">Шартномаҳои нав</p>
              </div>
           </div>
           
           <div className="premium-card p-6 flex items-center gap-5 bg-emerald-50 border-emerald-100">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
                 <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : todayApproved}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-1">Имрӯз тасдиқ шуд</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 bg-rose-50 border-rose-100">
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20">
                 <XCircle className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : todayRejected}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 mt-1">Рад карда шуд</p>
              </div>
           </div>
        </div>

        {/* ── Tabs Content ──────────────────────────────────── */}
        <Tabs defaultValue="contracts" className="space-y-8">
           <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <TabsList className="bg-slate-100/50 p-1 rounded-2xl h-14 border border-slate-200">
                 <TabsTrigger value="contracts" className="rounded-xl px-8 h-12 data-[state=active]:premium-shadow data-[state=active]:bg-white font-black text-[10px] uppercase tracking-widest">
                    Шартномаҳо ({contracts.length})
                 </TabsTrigger>
                 <TabsTrigger value="syllabi" className="rounded-xl px-8 h-12 data-[state=active]:premium-shadow data-[state=active]:bg-white font-black text-[10px] uppercase tracking-widest">
                    Силлабусҳо (0)
                 </TabsTrigger>
                 <TabsTrigger value="orders" className="rounded-xl px-8 h-12 data-[state=active]:premium-shadow data-[state=active]:bg-white font-black text-[10px] uppercase tracking-widest">
                    Фармонҳо (0)
                 </TabsTrigger>
              </TabsList>

              <div className="relative w-full lg:w-96">
                 <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                 <Input 
                    placeholder="Ҷустуҷӯ бо номи донишҷӯ..."
                    className="h-12 pl-11 bg-white/60 border-slate-200 rounded-xl font-medium focus-visible:ring-primary/20"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                 />
              </div>
           </div>

           <TabsContent value="contracts" className="mt-0 focus-visible:outline-none">
              {loading ? (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-[32px]" />)}
                 </div>
              ) : filteredContracts.length === 0 ? (
                 <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
                    <ClipboardCheck className="h-16 w-16 mx-auto text-slate-200" />
                    <div>
                       <p className="text-lg font-bold text-slate-700">Тасдиқи интизорӣ нест</p>
                       <p className="text-sm text-slate-400 font-medium">Ҳамаи дархостҳо баррасӣ карда шудаанд.</p>
                    </div>
                 </div>
              ) : viewMode === "grid" ? (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredContracts.map((c) => (
                       <PremiumCard key={c.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all border-white/40">
                          <div className="p-8 space-y-6">
                             <div className="flex items-start justify-between">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner group-hover:scale-110 transition-transform">
                                   <User className="h-6 w-6" />
                                </div>
                                <SmartBadge variant="warn" className="text-[8px] uppercase tracking-widest px-2">Интизорӣ</SmartBadge>
                             </div>

                             <div>
                                <h4 className="font-black text-slate-800 text-lg leading-tight line-clamp-2">{c.studentName}</h4>
                                <p className="text-xs font-bold text-primary mt-1">{c.groupName}</p>
                             </div>

                             <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-3">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-tighter text-slate-400">
                                   <span>Маблағи шартнома</span>
                                   <span className="text-slate-800 tabular-nums">{c.amount.toLocaleString()} TJS</span>
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-tighter text-slate-400">
                                   <span>Пардохт шудааст</span>
                                   <span className="text-emerald-600 tabular-nums">{c.paidAmount.toLocaleString()} TJS</span>
                                </div>
                             </div>

                             <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
                                <div className="flex items-center gap-1.5">
                                   <Clock className="h-3 w-3" />
                                   {c.submittedAt ? format(new Date(c.submittedAt), "dd.MM.yyyy") : "—"}
                                </div>
                                <Button variant="ghost" className="h-6 px-2 text-[8px] hover:bg-indigo-50">Дидан <ExternalLink className="ml-1 h-3 w-3" /></Button>
                             </div>

                             <div className="grid grid-cols-2 gap-3">
                                <Button 
                                   onClick={() => handleDecide(c.id, "rejected")}
                                   variant="outline" 
                                   className="rounded-xl h-11 font-black text-[10px] uppercase tracking-widest hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100"
                                >
                                   Рад кардан
                                </Button>
                                <Button 
                                   onClick={() => handleDecide(c.id, "verified")}
                                   className="rounded-xl h-11 premium-shadow font-black text-[10px] uppercase tracking-widest gap-2"
                                >
                                   Тасдиқ <CheckCircle2 className="h-4 w-4" />
                                </Button>
                             </div>
                          </div>
                       </PremiumCard>
                    ))}
                 </div>
              ) : (
                 <div className="premium-card overflow-hidden border-none shadow-xl shadow-slate-200/30">
                    <table className="w-full">
                       <thead>
                          <tr className="bg-slate-50/50">
                             <th className="py-4 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Донишҷӯ</th>
                             <th className="py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Гурӯҳ</th>
                             <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Маблағ</th>
                             <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Пардохт</th>
                             <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Сана</th>
                             <th className="py-4 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">Амалҳо</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-50">
                          {filteredContracts.map((c) => (
                             <tr key={c.id} className="hover:bg-slate-50/30 transition-all group">
                                <td className="py-5 px-8 font-bold text-slate-800 text-sm">{c.studentName}</td>
                                <td className="py-5 text-sm font-bold text-slate-400">{c.groupName}</td>
                                <td className="py-5 text-center font-black text-slate-800 tabular-nums text-xs">{c.amount.toLocaleString()}</td>
                                <td className="py-5 text-center font-black text-emerald-600 tabular-nums text-xs">{c.paidAmount.toLocaleString()}</td>
                                <td className="py-5 text-center text-xs font-medium text-slate-400">
                                   {c.submittedAt ? format(new Date(c.submittedAt), "dd.MM.yyyy") : "—"}
                                </td>
                                <td className="py-5 px-8 text-right space-x-2">
                                   <Button onClick={() => handleDecide(c.id, "rejected")} variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-rose-50 text-rose-500"><XCircle className="h-5 w-5" /></Button>
                                   <Button onClick={() => handleDecide(c.id, "verified")} variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-emerald-50 text-emerald-500"><CheckCircle2 className="h-5 w-5" /></Button>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              )}
           </TabsContent>

           <TabsContent value="syllabi">
              <div className="premium-card py-32 text-center bg-white/30 border-dashed border-2">
                 <p className="text-sm font-bold text-slate-400">Дархост барои тасдиқи силлабусҳо нест</p>
              </div>
           </TabsContent>

           <TabsContent value="orders">
              <div className="premium-card py-32 text-center bg-white/30 border-dashed border-2">
                 <p className="text-sm font-bold text-slate-400">Дархост барои тасдиқи фармонҳо нест</p>
              </div>
           </TabsContent>
        </Tabs>

        {/* ── AI Summary Footer ─────────────────────────────── */}
        <div className="premium-card p-6 bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-10">
              <Sparkles className="h-20 w-20 text-indigo-400" />
           </div>
           <div className="flex items-start gap-4 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-indigo-300 border border-white/10 shadow-inner shrink-0">
                 <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-2">
                 <h4 className="font-black text-[10px] uppercase tracking-[0.3em] text-indigo-300">AI Approval Summary</h4>
                 <p className="text-xs text-indigo-100/70 leading-relaxed font-medium max-w-2xl">
                    Айни замон {contracts.length} дархости шартнома дар навбати тасдиқ мебошад. 
                    Шумо метавонед онҳоро якҷоя ё алоҳида баррасӣ кунед. Натиҷаҳо дар ҳолати воқеӣ нав карда мешаванд.
                 </p>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
