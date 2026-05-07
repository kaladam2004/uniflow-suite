import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  ShieldAlert, Search, Filter, AlertTriangle, 
  UserX, Clock, CheckCircle2, ChevronRight,
  Sparkles, Mail, Phone, Info, GraduationCap,
  Users2, LayoutGrid, List
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface StudentRisk {
  id: string;
  student_id_number: string;
  first_name: string;
  last_name: string;
  group_name: string;
  course: number;
  contract_status: "none" | "submitted" | "verified" | "rejected" | "pending" | "paid" | "not_submitted";
  balance_amount: number;
  risk_level: "high" | "medium" | "low";
}

export default function DeanBlockedPage() {
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;

  const [students, setStudents] = useState<StudentRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  useEffect(() => {
    if (!facultyId) return;
    void loadRiskStudents();
  }, [facultyId]);

  const loadRiskStudents = async () => {
    try {
      setLoading(true);
      
      // 1. Get current academic year
      const { data: yearData } = await supabase
        .from("academic_years")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();
      
      if (!yearData) {
        toast.error("Соли таълимии ҷорӣ ёфт нашуд");
        setLoading(false);
        return;
      }

      // 2. Get all students of this faculty
      const { data: studentsData, error: stuError } = await supabase
        .from("students")
        .select(`
          id, student_id_number, course,
          profile:profiles!students_user_id_fkey(first_name, last_name),
          group:groups(name)
        `)
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null);

      if (stuError) throw stuError;

      // 3. Get all contracts for current year
      const { data: contractsData } = await supabase
        .from("student_contracts")
        .select("student_id, status, balance_amount")
        .eq("academic_year_id", yearData.id)
        .is("deleted_at", null);

      const contractMap = new Map();
      (contractsData ?? []).forEach(c => contractMap.set(c.student_id, c));

      // 4. Enrich students with risk status
      const enriched: StudentRisk[] = (studentsData ?? []).map((s: any) => {
        const contract = contractMap.get(s.id);
        const status = contract?.status || "none";
        const balance = Number(contract?.balance_amount) || 0;
        
        let risk_level: "high" | "medium" | "low" = "low";
        if (status === "none" || status === "rejected" || status === "not_submitted") {
          risk_level = "high";
        } else if (status === "submitted" || status === "pending") {
          risk_level = "medium";
        }

        return {
          id: s.id,
          student_id_number: s.student_id_number,
          first_name: s.profile?.first_name || "—",
          last_name: s.profile?.last_name || "—",
          group_name: s.group?.name || "—",
          course: s.course,
          contract_status: status,
          balance_amount: balance,
          risk_level
        };
      });

      // Filter only those at risk (not verified or paid)
      setStudents(enriched.filter(s => s.contract_status !== "verified" && s.contract_status !== "paid"));
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузории маълумот: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const matchesSearch = `${s.first_name} ${s.last_name} ${s.student_id_number}`.toLowerCase().includes(search.toLowerCase());
      const matchesRisk = riskFilter === "all" || s.risk_level === riskFilter;
      return matchesSearch && matchesRisk;
    });
  }, [students, search, riskFilter]);

  const stats = useMemo(() => {
    return {
      high: students.filter(s => s.risk_level === "high").length,
      medium: students.filter(s => s.risk_level === "medium").length,
      total: students.length
    };
  }, [students]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldAlert className="h-3 w-3 mr-1 text-rose-500" />
              Назорати академия
            </div>
            <h1 className="premium-h1">Донишҷӯёни блокшудан мумкин</h1>
            <p className="premium-subtitle">Рӯйхати донишҷӯёне, ки шартномаашон тасдиқ нашудааст ва хатари маҳрум шудан аз имтиҳонро доранд.</p>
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
             <Button variant="outline" onClick={loadRiskStudents} className="h-11 px-6 rounded-xl border-slate-200 font-black text-[10px] uppercase tracking-widest gap-2">
                Навсозӣ
             </Button>
          </div>
        </div>

        {/* ── Stats Summary ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="premium-card p-6 flex items-center gap-5 bg-rose-50 border-rose-100">
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20">
                 <UserX className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.high}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 mt-1">Хатари баланд</p>
              </div>
           </div>
           
           <div className="premium-card p-6 flex items-center gap-5 bg-amber-50 border-amber-100">
              <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20">
                 <Clock className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.medium}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 mt-1">Дар баррасӣ</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 bg-slate-50 border-slate-200">
              <div className="w-14 h-14 rounded-2xl bg-slate-800 text-white flex items-center justify-center shadow-lg shadow-slate-900/20">
                 <ShieldAlert className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.total}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mt-1">Ҷамъи дар хатар</p>
              </div>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯ бо ном ё ID-и донишҷӯ..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="h-8 w-px bg-slate-200 hidden lg:block" />

           <div className="flex items-center gap-3 w-full lg:w-auto">
              <Select value={riskFilter} onValueChange={setRiskFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Дараҷаи хатар" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="all" className="font-bold">Ҳама дараҷаҳо</SelectItem>
                    <SelectItem value="high" className="text-rose-600 font-bold text-xs uppercase tracking-widest">Хатари баланд</SelectItem>
                    <SelectItem value="medium" className="text-amber-600 font-bold text-xs uppercase tracking-widest">Хатари миёна</SelectItem>
                 </SelectContent>
              </Select>

              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
                 <Filter className="h-4 w-4" />
              </Button>
           </div>
        </div>

        {/* ── Students List ──────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-[32px]" />)}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
             <CheckCircle2 className="h-16 w-16 mx-auto text-emerald-200" />
             <p className="text-lg font-bold text-slate-700">Ҳамаи донишҷӯён шартнома доранд</p>
             <p className="text-sm text-slate-500">Дар айни замон ягон донишҷӯ дар хатари блокшавӣ нест.</p>
          </div>
        ) : (
          <div className={cn(
            "grid gap-6",
            viewMode === "grid" ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"
          )}>
            {filteredStudents.map((s) => (
              <PremiumCard key={s.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all border-white/40">
                <div className={cn(
                  "p-6 flex items-start gap-4",
                  viewMode === "list" ? "flex-row" : "flex-col"
                )}>
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg group-hover:scale-110 transition-transform",
                    s.risk_level === "high" ? "bg-rose-50 text-rose-600 shadow-rose-500/10" : "bg-amber-50 text-amber-600 shadow-amber-500/10"
                  )}>
                    {s.risk_level === "high" ? <ShieldAlert className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <SmartBadge variant={s.risk_level === "high" ? "rose" : "warn"} className="text-[8px] uppercase px-2">
                        {s.risk_level === "high" ? "Хатари баланд" : "Хатари миёна"}
                      </SmartBadge>
                      <span className="text-[10px] font-black text-slate-400 tabular-nums">ID: {s.student_id_number}</span>
                    </div>
                    <h4 className="font-black text-slate-800 text-lg leading-tight truncate">
                      {s.last_name} {s.first_name}
                    </h4>
                    <div className="flex items-center gap-3 mt-2">
                       <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <Users2 className="h-3.5 w-3.5 text-primary" />
                          {s.group_name}
                       </div>
                       <div className="w-1 h-1 rounded-full bg-slate-300" />
                       <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <GraduationCap className="h-3.5 w-3.5 text-primary" />
                          {s.course}-ум курс
                       </div>
                    </div>
                  </div>

                  {viewMode === "list" && (
                    <div className="hidden lg:flex items-center gap-8 px-8 border-l border-slate-100">
                       <div className="space-y-1">
                          <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Ҳолати шартнома</p>
                          <div className="text-xs font-bold text-slate-700">
                             {s.contract_status === "none" ? "Умуман нест" : s.contract_status === "submitted" ? "Дар баррасӣ" : "Рад шудааст"}
                          </div>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Бақия</p>
                          <div className={cn("text-sm font-black", s.balance_amount > 0 ? "text-rose-600" : "text-slate-800")}>
                             {s.balance_amount.toLocaleString()} с.
                          </div>
                       </div>
                    </div>
                  )}

                  <div className={cn(
                    "flex gap-2",
                    viewMode === "list" ? "ml-auto" : "w-full pt-4 border-t border-slate-50 mt-4"
                  )}>
                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary transition-colors">
                      <Phone className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary transition-colors">
                      <Mail className="h-4 w-4" />
                    </Button>
                    <Button className={cn(
                      "rounded-xl h-10 font-black text-[10px] uppercase tracking-widest gap-2",
                      viewMode === "list" ? "px-6" : "flex-1"
                    )}>
                      Тафсилот <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </PremiumCard>
            ))}
          </div>
        )}

        {/* ── AI Advisor ────────────────────────────────────── */}
        <div className="premium-card p-8 bg-gradient-to-br from-indigo-600 to-violet-700 text-white border-none relative overflow-hidden mt-10">
           <div className="absolute top-0 right-0 p-12 opacity-10 rotate-12">
              <Sparkles className="h-32 w-32" />
           </div>
           <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="w-20 h-20 rounded-[30px] bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
                 <Sparkles className="h-10 w-10 text-white" />
              </div>
              <div className="space-y-3 flex-1">
                 <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-200">
                    <div className="w-8 h-px bg-indigo-200" />
                    AI Academic Risk Advisor
                 </div>
                 <h3 className="text-2xl font-black tracking-tight">Таҳлили AI-и хатарҳо</h3>
                 <p className="text-indigo-100/80 text-sm font-medium leading-relaxed max-w-3xl">
                    Аз ҷамъи {stats.total} донишҷӯи дар хатар буда, {stats.high} нафари онҳо хатари баланди маҳрум шудан аз имтиҳонро доранд (шартнома умуман нест). 
                    Тавсия дода мешавад, ки бо волидайни ин донишҷӯён тавассути системаи огоҳиномаҳо тамос гиред.
                 </p>
              </div>
              <Button className="h-12 px-8 rounded-2xl bg-white text-indigo-600 hover:bg-white/90 font-black text-xs uppercase tracking-widest shadow-xl">
                 Огоҳинома фиристодан
              </Button>
           </div>
        </div>

      </div>
    </div>
  );
}
