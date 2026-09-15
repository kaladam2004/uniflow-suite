import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StudentExportDialog } from "@/components/smart/StudentExportDialog";
import { TeacherExportDialog } from "@/components/smart/TeacherExportDialog";
import { DebtExportDialog } from "@/components/smart/DebtExportDialog";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";
import { Activity, FileSpreadsheet, ChevronDown, GraduationCap, BookOpen, ClipboardCheck, Users, Sparkles } from "lucide-react";
import { usePerformanceData } from "./performance/usePerformanceData";
import { HealthSummary } from "./performance/HealthSummary";
import { AcademicPillar, computeAcademicHealth } from "./performance/AcademicPillar";
import { EnrollmentPillar, computeEnrollmentHealth } from "./performance/EnrollmentPillar";
import { HrPillar, computeHrHealth } from "./performance/HrPillar";
import { FinancePillar, computeFinanceHealth } from "./performance/FinancePillar";
import { GovernancePillar, computeGovernanceHealth } from "./performance/GovernancePillar";
import { RiskPillar, computeRiskHealth } from "./performance/RiskPillar";
import { PILLARS, PillarKey, SEMESTER_LABEL, PRIMARY } from "./performance/types";
import { invokeAIAssistant } from "@/lib/aiChat";

/* ══════════════════════════════════════════════════════════════════════
   University Performance Command Center — /rector/performance

   Шаш pillar-и воқеии амалиёти донишгоҳ (на танҳо натиҷаи донишҷӯён):
   Академӣ · Контингент · Кадрҳо · Молия · Идоракунӣ · Хатар.
   Ҳар pillar KPI, рейтинг, drill-down, root-cause ва alert-ҳои марбути
   худро дорад; ин файл танҳо ҳолати умумӣ (семестр, pillar, AI, экспорт)-
   ро идора мекунад — ҳисоби воқеӣ дар performance/*Pillar.tsx аст.
   ══════════════════════════════════════════════════════════════════════ */
export default function RectorPerformancePage() {
  const data = usePerformanceData();
  const [searchParams] = useSearchParams();
  const pillarParam = searchParams.get("pillar");
  const initialPillar = PILLARS.some(p => p.key === pillarParam) ? (pillarParam as PillarKey) : "academic";
  const [activePillar, setActivePillar] = useState<PillarKey>(initialPillar);
  const [activeDialog, setActiveDialog] = useState<string | null>(null);
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const activePillarRef = useRef(activePillar);
  const refSemesterRef = useRef(data.referenceSemesterId);

  useEffect(() => { activePillarRef.current = activePillar; }, [activePillar]);
  useEffect(() => { refSemesterRef.current = data.referenceSemesterId; }, [data.referenceSemesterId]);
  useEffect(() => { setAiNarrative(null); }, [activePillar, data.referenceSemesterId]);

  useEffect(() => {
    if (data.loading || aiNarrative || aiLoading || !data.org) return;
    const healthFns: Record<PillarKey, () => { headline: string; sub: string }> = {
      academic: () => computeAcademicHealth(data), enrollment: () => computeEnrollmentHealth(data),
      hr: () => computeHrHealth(data), finance: () => computeFinanceHealth(data),
      governance: () => computeGovernanceHealth(data), risk: () => computeRiskHealth(data),
    };
    const requestedPillar = activePillar;
    const requestedSemester = data.referenceSemesterId;
    const pillarDef = PILLARS.find(p => p.key === requestedPillar)!;
    const h = healthFns[requestedPillar]();
    if (h.headline === "—") return;
    setAiLoading(true);
    const prompt = `Ту ёрдамчии таҳлилии ректори донишгоҳ ҳастӣ. Мавзӯъ: "${pillarDef.label}". Нишондиҳандаи асосӣ: ${h.headline}. Ҳолат: ${h.sub}. Бе даъвати ягон tool, танҳо дар асоси ин маълумот 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — арзёбӣ ва як тавсияи амалӣ барои ректор. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:`;
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 9000));
    Promise.race([
      invokeAIAssistant(supabase, { messages: [{ role: "user", content: prompt }] }).catch(() => null),
      timeout,
    ]).then(reply => {
      // Агар корбар пеш аз баргаштани ҷавоб pillar/семестрро иваз карда бошад, ин ҷавоби кӯҳнашударо сарфи назар мекунем
      if (requestedPillar !== activePillarRef.current || requestedSemester !== refSemesterRef.current) return;
      if (typeof reply === "string" && reply.trim()) setAiNarrative(reply.trim());
    })
      .catch(() => {})
      .finally(() => setAiLoading(false));
  }, [activePillar, data, aiNarrative, aiLoading]);

  if (data.loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const ActivePillarComponent = {
    academic: AcademicPillar, enrollment: EnrollmentPillar, hr: HrPillar,
    finance: FinancePillar, governance: GovernancePillar, risk: RiskPillar,
  }[activePillar];
  const activeLabel = PILLARS.find(p => p.key === activePillar)!.label;

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">

      {/* ── Сарлавҳа ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-2" style={{ background: "hsl(243 75% 59% / 0.1)" }}>
            <Activity className="h-3 w-3" style={{ color: PRIMARY }} />
            <span className="text-[10.5px] font-black uppercase tracking-widest" style={{ color: PRIMARY }}>University Performance Command Center</span>
          </div>
          <h1 className="text-[22px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Идоракунии натиҷабахшии донишгоҳ</h1>
          <p className="text-[12.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Академӣ · Контингент · Кадрҳо · Молия · Идоракунӣ · Хатар — дар як назар
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={data.referenceSemesterId ?? undefined} onValueChange={data.setReferenceSemesterId}>
            <SelectTrigger className="h-10 w-56 rounded-xl text-[12.5px] font-semibold">
              <SelectValue placeholder="Семестр" />
            </SelectTrigger>
            <SelectContent>
              {[...data.semesters].reverse().map(s => (
                <SelectItem key={s.id} value={s.id}>{SEMESTER_LABEL[s.type] ?? s.type} · {s.yearName}{s.isCurrent ? " (ҷорӣ)" : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-10 px-4 rounded-xl text-[12.5px] font-semibold flex items-center gap-1.5"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                <FileSpreadsheet className="h-3.5 w-3.5" />Экспорт<ChevronDown className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
              <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={() => setActiveDialog("students")}>
                <GraduationCap className="h-3.5 w-3.5" />Рӯйхати донишҷӯён
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={() => setActiveDialog("teachers")}>
                <BookOpen className="h-3.5 w-3.5" />Рӯйхати омӯзгорон
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={() => setActiveDialog("debt")}>
                <ClipboardCheck className="h-3.5 w-3.5" />Рӯйхати қарздорон
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={() => setActiveDialog("attendance")}>
                <Users className="h-3.5 w-3.5" />Давомоти кулл
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Health Summary — ҳамаи 6 pillar дар як назар ── */}
      <HealthSummary data={data} active={activePillar} onSelect={setActivePillar} />

      {/* ── AI narrative барои pillar-и фаъол ── */}
      <div className="rounded-2xl p-5 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg, #4338ca, #7c3aed)" }}>
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 flex items-start gap-3">
          <div className="p-2 bg-white/15 rounded-xl flex-shrink-0"><Sparkles className="h-4 w-4" /></div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[13px] font-black mb-1">Хулосаи AI — {activeLabel}</h3>
            {aiLoading && !aiNarrative && (
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-white/15 animate-pulse" />
                <div className="h-2.5 w-3/5 rounded-full bg-white/15 animate-pulse" />
              </div>
            )}
            {aiNarrative ? (
              <p className="text-[12px] leading-relaxed text-white/90">{aiNarrative}</p>
            ) : !aiLoading && <p className="text-[12px] text-white/60 italic">Хулоса дастрас нест</p>}
          </div>
        </div>
      </div>

      {/* ── Мундариҷаи pillar-и фаъол ── */}
      <ActivePillarComponent data={data} />

      {/* Export Dialogs */}
      <StudentExportDialog isOpen={activeDialog === "students"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <TeacherExportDialog isOpen={activeDialog === "teachers"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <DebtExportDialog isOpen={activeDialog === "debt"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <AttendanceExportDialog isOpen={activeDialog === "attendance"} onClose={() => setActiveDialog(null)} facultyId={null} />
    </div>
  );
}
