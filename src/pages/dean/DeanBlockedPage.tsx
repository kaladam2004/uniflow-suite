import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  ShieldAlert, Search, Filter, AlertTriangle, 
  UserX, Clock, CheckCircle2, ChevronRight,
  Sparkles, Mail, Phone, Info, GraduationCap,
  Users2, LayoutGrid, List, RefreshCw,
  TrendingDown, FileWarning, Activity,
  ArrowUpRight, History, CreditCard, AlertCircle,
  MoreVertical
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge, SmartStatCard } from "@/components/smart";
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
import { useNavigate, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";

interface StudentRisk {
  id: string;
  student_id_number: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  group_name: string;
  course: number;
  gpa: number | null;
  risk_level: "critical" | "high" | "medium" | "low";
  categories: ("financial" | "academic" | "behavioral")[];
  reasons: string[];
  is_blocked: boolean;
  balance_amount: number;
  contract_status: string;
  created_at?: string;
}

export default function DeanBlockedPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;

  const [students, setStudents] = useState<StudentRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");

  useEffect(() => {
    if (!facultyId) return;
    void loadRiskData();
  }, [facultyId]);

  const loadRiskData = async () => {
    try {
      setLoading(true);
      const { data: yearData } = await supabase.from("academic_years").select("id").eq("is_current", true).maybeSingle();
      if (!yearData) {
        toast.error("Соли таълимӣ ёфт нашуд");
        setLoading(false);
        return;
      }
      const { data: studentsData, error: stuError } = await supabase
        .from("students")
        .select(`id, student_id_number, course, gpa, profile:profiles!students_profile_fkey(first_name, last_name, avatar_url, status), group:groups(name)`)
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null);
      if (stuError) throw stuError;

      const { data: contractsData } = await supabase.from("student_contracts").select("student_id, status, balance_amount").eq("academic_year_id", yearData.id).is("deleted_at", null);
      const contractMap = new Map();
      (contractsData ?? []).forEach(c => contractMap.set(c.student_id, c));

      const { data: alertsData } = await supabase.from("risk_alerts").select("student_id, risk_level, reason, created_at").eq("is_resolved", false);
      const alertsMap = new Map();
      (alertsData ?? []).forEach(a => {
        if (!alertsMap.has(a.student_id)) alertsMap.set(a.student_id, []);
        alertsMap.get(a.student_id).push(a);
      });

      const unified: StudentRisk[] = (studentsData ?? []).map((s: any) => {
        const contract = contractMap.get(s.id);
        const alerts = alertsMap.get(s.id) || [];
        const isProfileBlocked = s.profile?.status === "blocked";
        const categories: ("financial" | "academic" | "behavioral")[] = [];
        const reasons: string[] = [];
        let risk_level: "critical" | "high" | "medium" | "low" = "low";

        const balance = Number(contract?.balance_amount) || 0;
        const cStatus = contract?.status || "none";
        if (balance > 0 || ["none", "rejected", "not_submitted"].includes(cStatus)) {
          categories.push("financial");
          reasons.push(balance > 0 ? `Қарздорӣ: ${balance.toLocaleString()} с.` : "Шартнома нест");
          risk_level = "high";
        }
        if (alerts.length > 0 || (s.gpa !== null && s.gpa < 2.0)) {
          categories.push("academic");
          alerts.forEach((a: any) => {
            reasons.push(a.reason);
            if (a.risk_level === "critical") risk_level = "critical";
            else if (a.risk_level === "high" && risk_level !== "critical") risk_level = "high";
          });
          if (s.gpa !== null && s.gpa < 2.0) reasons.push(`GPA паст: ${s.gpa}`);
        }
        if (isProfileBlocked) {
          categories.push("behavioral");
          reasons.push("Блокшавии маъмурӣ");
          risk_level = "critical";
        }
        return {
          id: s.id, student_id_number: s.student_id_number,
          first_name: s.profile?.first_name || "—", last_name: s.profile?.last_name || "—",
          avatar_url: s.profile?.avatar_url, group_name: s.group?.name || "—",
          course: s.course, gpa: s.gpa, risk_level, categories, reasons,
          is_blocked: isProfileBlocked, balance_amount: balance, contract_status: cStatus
        };
      });
      setStudents(unified.filter(s => s.categories.length > 0));
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  };

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const name = `${s.first_name} ${s.last_name} ${s.student_id_number}`.toLowerCase();
      const matchesSearch = name.includes(search.toLowerCase());
      const matchesCategory = categoryFilter === "all" || s.categories.includes(categoryFilter as any);
      const matchesRisk = riskFilter === "all" || s.risk_level === riskFilter;
      return matchesSearch && matchesCategory && matchesRisk;
    });
  }, [students, search, categoryFilter, riskFilter]);

  const stats = useMemo(() => ({
    critical: students.filter(s => s.risk_level === "critical").length,
    high: students.filter(s => s.risk_level === "high").length,
    total: students.length
  }), [students]);

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-500">
             <div className="w-10 h-px bg-rose-500" /> Risk Intelligence
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight leading-none">Донишҷӯёни дар хатар</h1>
          <p className="text-slate-500 text-sm md:text-base font-medium max-w-2xl">Мониторинги муттаҳидшудаи вазъи академӣ ва молиявӣ.</p>
        </div>
        <div className="flex items-center gap-3 bg-white/50 backdrop-blur-md p-1.5 rounded-2xl border border-white shadow-sm">
          <div className="relative md:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input placeholder="Ҷустуҷӯ..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 bg-white/80 border-none rounded-xl text-sm font-medium focus-visible:ring-1 focus-visible:ring-rose-500/20" />
          </div>
          <Button variant="ghost" size="icon" onClick={() => loadRiskData()} className="h-10 w-10 rounded-xl hover:bg-white"><RefreshCw className={cn("h-4 w-4 text-slate-500", loading && "animate-spin")} /></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <SmartStatCard label="Критикоӣ" value={stats.critical} icon={ShieldAlert} tone="rose" className="bg-white border-none shadow-sm rounded-2xl p-6" />
        <SmartStatCard label="Хатари баланд" value={stats.high} icon={AlertTriangle} tone="amber" className="bg-white border-none shadow-sm rounded-2xl p-6" />
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Activity} tone="neutral" className="bg-white border-none shadow-sm rounded-2xl p-6" />
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-white/40 p-2 rounded-2xl border border-white/40 shadow-sm">
         <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-40 bg-white/80 border-none rounded-xl font-bold text-[10px] uppercase tracking-wider"><SelectValue placeholder="Намуд" /></SelectTrigger>
            <SelectContent className="rounded-xl border-none shadow-2xl"><SelectItem value="all" className="font-bold">Ҳама навъҳо</SelectItem><SelectItem value="academic" className="font-bold text-indigo-600">Академикӣ</SelectItem><SelectItem value="financial" className="font-bold text-amber-600">Молиявӣ</SelectItem><SelectItem value="behavioral" className="font-bold text-rose-600">Интизомӣ</SelectItem></SelectContent>
         </Select>
         <Select value={riskFilter} onValueChange={setRiskFilter}>
            <SelectTrigger className="h-9 w-40 bg-white/80 border-none rounded-xl font-bold text-[10px] uppercase tracking-wider"><SelectValue placeholder="Дараҷа" /></SelectTrigger>
            <SelectContent className="rounded-xl border-none shadow-2xl"><SelectItem value="all" className="font-bold">Ҳама дараҷаҳо</SelectItem><SelectItem value="critical" className="font-bold text-rose-600">Критикоӣ</SelectItem><SelectItem value="high" className="font-bold text-amber-600">Баланд</SelectItem><SelectItem value="medium" className="font-bold text-blue-600">Миёна</SelectItem></SelectContent>
         </Select>
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[24px] overflow-hidden">
        <div className="p-5 border-b border-slate-100/50 bg-white/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="w-9 h-9 rounded-xl bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20"><FileWarning className="h-4.5 w-4.5" /></div>
             <div><h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Рӯйхати назоратӣ</h3><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">Monitoring List</p></div>
          </div>
          <Badge className="bg-rose-50 text-rose-600 hover:bg-rose-50 border-rose-100 px-3 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-lg">{filteredStudents.length} ҳолат</Badge>
        </div>

        <div className="divide-y divide-slate-100/50">
           {loading ? Array.from({ length: 4 }).map((_, i) => (<div key={i} className="p-6 space-y-3"><Skeleton className="h-4 w-1/4 rounded-lg" /><Skeleton className="h-14 w-full rounded-xl" /></div>)) : filteredStudents.length === 0 ? (<div className="py-20 text-center space-y-3"><div className="w-14 h-14 bg-emerald-50 text-emerald-500 rounded-2xl flex items-center justify-center mx-auto"><CheckCircle2 className="h-7 w-7" /></div><p className="text-sm font-bold text-slate-700">Ягон хатар ёфт нашуд</p></div>) : (
              filteredStudents.map((s) => (
                 <div key={s.id} className="group p-5 hover:bg-white/80 transition-all duration-300">
                    <div className="flex flex-col xl:flex-row xl:items-center gap-8">
                       <div className="flex-1 min-w-0"><div className="flex items-start gap-4">
                             <div className="relative shrink-0"><div className={cn("w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center font-bold text-sm shadow-sm border border-white", s.risk_level === "critical" ? "bg-rose-50 text-rose-600" : s.risk_level === "high" ? "bg-amber-50 text-amber-600" : "bg-indigo-50 text-indigo-600")}>{s.avatar_url ? <img src={s.avatar_url} className="w-full h-full object-cover" alt="" /> : <span>{s.first_name[0]}{s.last_name[0]}</span>}</div><div className={cn("absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white", s.risk_level === "critical" ? "bg-rose-500" : s.risk_level === "high" ? "bg-amber-500" : "bg-blue-500")} /></div>
                             <div className="space-y-1 min-w-0"><h4 className="text-[15px] font-bold text-slate-900 truncate group-hover:text-rose-600 transition-colors">{s.last_name} {s.first_name}</h4><div className="flex flex-wrap items-center gap-2"><span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md uppercase tracking-tighter">{s.group_name}</span><span className="text-[9px] font-bold text-slate-400">ID: {s.student_id_number}</span></div></div>
                          </div></div>
                       <div className="flex items-center gap-6 xl:w-[200px]"><div className="space-y-1 text-center"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">GPA</p><div className={cn("h-8 px-3 rounded-xl flex items-center justify-center font-bold text-xs", (s.gpa ?? 0) < 2.5 ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-slate-700")}>{s.gpa?.toFixed(2) || "0.00"}</div></div><div className="h-7 w-px bg-slate-100" /><div className="space-y-1 text-center"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Дараҷа</p><div className={cn("h-8 px-3 rounded-xl flex items-center justify-center font-bold text-[9px] uppercase tracking-wider border", s.risk_level === "critical" ? "bg-rose-50 text-rose-600 border-rose-100" : s.risk_level === "high" ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100")}>{s.risk_level}</div></div></div>
                       <div className="xl:w-[350px]"><div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100/50 space-y-1.5">{s.reasons.slice(0, 2).map((r, i) => (<div key={i} className="flex items-start gap-2"><AlertCircle className="h-3 w-3 text-rose-400 mt-0.5 shrink-0" /><p className="text-[10px] font-medium text-slate-600 leading-tight line-clamp-1">{r}</p></div>))}{s.balance_amount > 0 && <div className="flex items-center justify-between pt-1 border-t border-slate-100 mt-1"><span className="text-[8px] font-bold text-slate-400 uppercase">Бақия:</span><span className="text-[11px] font-bold text-rose-600">{s.balance_amount.toLocaleString()} с.</span></div>}</div></div>
                       <div className="xl:w-[120px] flex items-center justify-end gap-2"><Button onClick={() => navigate(`/${base}/students/${s.id}`)} className="h-8 px-4 rounded-xl bg-slate-900 text-white font-bold text-[9px] uppercase tracking-widest hover:bg-rose-600 transition-all flex-1">ДИДАН</Button><Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl bg-slate-50 text-slate-400"><MoreVertical className="h-4 w-4" /></Button></div>
                    </div>
                 </div>
              ))
           )}
        </div>
      </div>
    </div>
  );
}
