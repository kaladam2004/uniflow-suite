import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  ShieldAlert, Search, AlertTriangle, CheckCircle2,
  RefreshCw, FileWarning, Activity, AlertCircle, X, ChevronRight, Sparkles,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useNavigate, useLocation } from "react-router-dom";

type RiskCategory = "financial" | "academic" | "behavioral";
type RiskLevel = "critical" | "high" | "medium" | "low";

interface StudentRisk {
  id: string; student_id_number: string; first_name: string; last_name: string;
  avatar_url: string | null; group_name: string; course: number; gpa: number | null;
  risk_level: RiskLevel; categories: RiskCategory[]; reasons: string[];
  is_blocked: boolean; balance_amount: number;
}

const RISK_STYLE: Record<RiskLevel, { bg: string; color: string; dot: string }> = {
  critical: { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)", dot: "hsl(0 84% 60%)" },
  high:     { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", dot: "hsl(38 92% 50%)" },
  medium:   { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", dot: "hsl(217 91% 60%)" },
  low:      { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))", dot: "hsl(var(--muted-foreground))" },
};
const RISK_LABEL: Record<RiskLevel, string> = { critical: "Критикӣ", high: "Баланд", medium: "Миёна", low: "Паст" };

export default function DeanBlockedPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [students, setStudents] = useState<StudentRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");

  const loadRiskData = async () => {
    if (!facultyId) return;
    try {
      setLoading(true);
      const { data: yearData } = await supabase.from("academic_years").select("id").eq("is_current", true).maybeSingle();
      if (!yearData) { toast.error("Соли таълимӣ ёфт нашуд"); setLoading(false); return; }

      const { data: studentsData, error: stuError } = await supabase
        .from("students")
        .select("id, student_id_number, course, gpa, profile:profiles!students_profile_fkey(first_name, last_name, avatar_url, status), group:groups(name)")
        .eq("faculty_id", facultyId).is("deleted_at", null);
      if (stuError) throw stuError;

      const { data: contractsData } = await supabase.from("student_contracts").select("student_id, status, balance_amount").eq("academic_year_id", yearData.id).is("deleted_at", null);
      const contractMap = new Map(contractsData?.map((c) => [c.student_id, c]));

      const { data: alertsData } = await supabase.from("risk_alerts").select("student_id, risk_level, reason, created_at").eq("is_resolved", false);
      const alertsMap = new Map<string, typeof alertsData>();
      (alertsData ?? []).forEach((a) => {
        if (!alertsMap.has(a.student_id)) alertsMap.set(a.student_id, []);
        alertsMap.get(a.student_id)!.push(a);
      });

      const unified: StudentRisk[] = (studentsData ?? []).map((s) => {
        const contract = contractMap.get(s.id);
        const alerts = alertsMap.get(s.id) ?? [];
        const isProfileBlocked = s.profile?.status === "blocked";
        const categories: RiskCategory[] = [];
        const reasons: string[] = [];
        let risk_level: RiskLevel = "low";

        const balance = Number(contract?.balance_amount) || 0;
        const cStatus = contract?.status || "none";
        if (balance > 0 || ["none", "rejected", "not_submitted"].includes(cStatus)) {
          categories.push("financial");
          reasons.push(balance > 0 ? `Қарздорӣ: ${balance.toLocaleString()} с.` : "Шартнома нест");
          risk_level = "high";
        }
        if (alerts.length > 0 || (s.gpa !== null && s.gpa < 2.0)) {
          categories.push("academic");
          alerts.forEach((a) => {
            reasons.push(a.reason);
            if (a.risk_level === "critical") risk_level = "critical";
            else if (a.risk_level === "high" && risk_level !== "critical") risk_level = "high";
          });
          if (s.gpa !== null && s.gpa < 2.0) reasons.push(`GPA паст: ${s.gpa}`);
        }
        if (isProfileBlocked) { categories.push("behavioral"); reasons.push("Блокшавии маъмурӣ"); risk_level = "critical"; }

        return {
          id: s.id, student_id_number: s.student_id_number,
          first_name: s.profile?.first_name || "—", last_name: s.profile?.last_name || "—",
          avatar_url: s.profile?.avatar_url ?? null, group_name: s.group?.name || "—",
          course: s.course, gpa: s.gpa, risk_level, categories, reasons,
          is_blocked: isProfileBlocked, balance_amount: balance,
        };
      });
      setStudents(unified.filter((s) => s.categories.length > 0));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setLoading(false); }
  };

  useEffect(() => { if (facultyId) void loadRiskData(); }, [facultyId]);

  const filteredStudents = useMemo(() => students.filter((s) => {
    const name = `${s.first_name} ${s.last_name} ${s.student_id_number}`.toLowerCase();
    return name.includes(search.toLowerCase()) &&
      (categoryFilter === "all" || s.categories.includes(categoryFilter as RiskCategory)) &&
      (riskFilter === "all" || s.risk_level === riskFilter);
  }), [students, search, categoryFilter, riskFilter]);

  
  const aiSummary = useMemo(() => {
    if (filteredStudents.length === 0) return null;
    const counts: Record<string, number> = {};
    filteredStudents.forEach(s => {
      s.reasons.forEach(r => {
        let key = r;
        if (r.startsWith("Қарздорӣ")) key = "Қарздории молиявӣ";
        else if (r.startsWith("GPA паст")) key = "Пешрафти сусти академӣ (GPA паст)";
        else if (r.startsWith("Шартнома нест")) key = "Надоштани шартнома";
        else if (r.startsWith("Блокшавии маъмурӣ")) key = "Қоидавайронкунии интизомӣ (Блок)";
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 5);
  }, [filteredStudents]);

  const stats = useMemo(() => ({
    critical: students.filter((s) => s.risk_level === "critical").length,
    high: students.filter((s) => s.risk_level === "high").length,
    total: students.length,
  }), [students]);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Донишҷӯёни дар хатар</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Мониторинги муттаҳидшудаи вазъи академӣ ва молиявӣ</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 w-[200px] text-[12.5px] rounded-xl outline-none" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <Button variant="outline" size="icon" onClick={() => void loadRiskData()} className="h-9 w-9 rounded-xl" disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: ShieldAlert, label: "Критикоӣ", value: stats.critical, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
          { icon: AlertTriangle, label: "Хатари баланд", value: stats.high, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: Activity, label: "Ҳамагӣ", value: stats.total, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-9 w-[160px] rounded-xl text-[12.5px]"><SelectValue placeholder="Намуд" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама навъҳо</SelectItem>
            <SelectItem value="academic">Академикӣ</SelectItem>
            <SelectItem value="financial">Молиявӣ</SelectItem>
            <SelectItem value="behavioral">Интизомӣ</SelectItem>
          </SelectContent>
        </Select>
        <Select value={riskFilter} onValueChange={setRiskFilter}>
          <SelectTrigger className="h-9 w-[160px] rounded-xl text-[12.5px]"><SelectValue placeholder="Дараҷа" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама дараҷаҳо</SelectItem>
            <SelectItem value="critical">Критикоӣ</SelectItem>
            <SelectItem value="high">Баланд</SelectItem>
            <SelectItem value="medium">Миёна</SelectItem>
          </SelectContent>
        </Select>
        {(categoryFilter !== "all" || riskFilter !== "all" || search) && (
          <button onClick={() => { setCategoryFilter("all"); setRiskFilter("all"); setSearch(""); }}
            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
            <X className="h-3 w-3" />Тоза кардан
          </button>
        )}
      </div>

      
      
      {/* AI Summary */}
      {!loading && filteredStudents.length > 0 && (
        <div className="rounded-3xl p-6 relative overflow-hidden mb-5 text-white" style={{ background: "hsl(253, 73%, 55%)", boxShadow: "0 10px 40px -10px hsl(253 73% 55% / 0.5)" }}>
          <div className="flex items-center gap-3 mb-5">
            <div className="h-10 w-10 rounded-full flex items-center justify-center bg-white/10">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-[17px] font-bold tracking-wide">Хулосаи AI</h3>
          </div>
          
          {(() => {
            const total = stats.critical + stats.high;
            const reasonsList = aiSummary || [];
            const topReason = reasonsList[0];
            const secondReason = reasonsList[1];
            return (
              <div className="space-y-6">
                <div className="pl-4 py-1 border-l-2 border-white/20 text-[14.5px] leading-relaxed text-white/90">
                  Таҳлили ман нишон медиҳад, ки айни замон {total} донишҷӯ дар ҳолати хатари баланд ва критикӣ қарор доранд. 
                  Сабаби асосии ин ҳолат <b>{topReason?.[0]?.toLowerCase()}</b> мебошад, ки ба {topReason?.[1]} донишҷӯ таъсир мерасонад. 
                  Агар ба ин масъала таваҷҷӯҳи ҷиддӣ дода нашавад, он метавонад ба хориҷшавии оммавии донишҷӯён ва паст шудани нишондоди умумии факултет оварда расонад. 
                  Тавсия медиҳам, ки фавран бо кураторони ин гурӯҳҳо ҷаласа ташкил карда, барномаи дастгирии инфиродӣ барои донишҷӯёни дар хатар қарордошта таҳия карда шавад.
                </div>
                
                <ul className="space-y-3 text-[14px] text-white/90">
                  <li className="flex items-start gap-3">
                    <span className="h-2 w-2 rounded-full bg-red-400 mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(248,113,113,0.8)]" />
                    <span>{stats.critical} донишҷӯ дар зинаи хатари критикӣ ва {stats.high} донишҷӯ дар хатари баланд қарор доранд.</span>
                  </li>
                  {topReason && (
                    <li className="flex items-start gap-3">
                      <span className="h-2 w-2 rounded-full bg-amber-400 mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                      <span>{topReason[0]} ҳамчун мушкилоти асосӣ ({topReason[1]} ҳолат) муайян карда шуд.</span>
                    </li>
                  )}
                  {secondReason && (
                    <li className="flex items-start gap-3">
                      <span className="h-2 w-2 rounded-full bg-yellow-400 mt-1.5 flex-shrink-0 shadow-[0_0_8px_rgba(250,204,21,0.8)]" />
                      <span>{secondReason[0]} низ ба {secondReason[1]} донишҷӯ таъсир расонида истодааст.</span>
                    </li>
                  )}
                </ul>
              </div>
            );
          })()}
        </div>
      )}

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.1)" }}><FileWarning className="h-4.5 w-4.5" style={{ color: "hsl(0 72% 44%)" }} /></div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати назоратӣ</h3>
          </div>
          <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>{filteredStudents.length} ҳолат</span>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-16 text-center">
            <div className="h-14 w-14 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
              <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(160 68% 30%)" }} />
            </div>
            <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ягон хатар ёфт нашуд</p>
          </div>
        ) : (
          <div>
            {filteredStudents.map((s) => {
              const rs = RISK_STYLE[s.risk_level];
              return (
                <div key={s.id} className="group p-4 flex flex-col xl:flex-row xl:items-center gap-4 cursor-pointer transition-colors" style={{ borderBottom: "1px solid hsl(var(--border))" }}
                  onClick={() => navigate(`/${base}/students/${s.id}`)}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="relative flex-shrink-0">
                      <div className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[12px]" style={{ background: rs.bg, color: rs.color }}>
                        {s.avatar_url ? <img src={s.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{s.first_name[0]}{s.last_name[0]}</span>}
                      </div>
                      <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full" style={{ background: rs.dot, border: "2px solid hsl(var(--card))" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.last_name} {s.first_name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{s.group_name}</span>
                        <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>ID: {s.student_id_number}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 xl:w-[180px] flex-shrink-0">
                    <div className="text-center">
                      <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</p>
                      <div className="h-7 px-2.5 rounded-lg flex items-center justify-center font-bold text-[11.5px] mt-0.5" style={{ background: (s.gpa ?? 0) < 2.5 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: (s.gpa ?? 0) < 2.5 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>
                        {s.gpa?.toFixed(2) ?? "0.00"}
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Дараҷа</p>
                      <div className="h-7 px-2.5 rounded-lg flex items-center justify-center font-bold text-[10.5px] mt-0.5" style={{ background: rs.bg, color: rs.color }}>{RISK_LABEL[s.risk_level]}</div>
                    </div>
                  </div>

                  <div className="xl:w-[320px] flex-shrink-0">
                    <div className="p-2.5 rounded-xl space-y-1" style={{ background: "hsl(var(--muted)/0.5)" }}>
                      {s.reasons.slice(0, 2).map((r, i) => (
                        <div key={i} className="flex items-start gap-1.5">
                          <AlertCircle className="h-3 w-3 mt-0.5 flex-shrink-0" style={{ color: "hsl(0 72% 44%)" }} />
                          <p className="text-[10.5px] leading-tight line-clamp-1" style={{ color: "hsl(var(--foreground))" }}>{r}</p>
                        </div>
                      ))}
                      {s.balance_amount > 0 && (
                        <div className="flex items-center justify-between pt-1 mt-1" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                          <span className="text-[9px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Бақия:</span>
                          <span className="text-[11px] font-bold" style={{ color: "hsl(0 72% 44%)" }}>{s.balance_amount.toLocaleString()} с.</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="hidden xl:flex items-center justify-center w-8 flex-shrink-0">
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
