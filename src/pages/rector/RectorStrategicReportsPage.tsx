/**
 * RectorStrategicReportsPage — Executive Strategic Decision & Reporting
 * Center (/rector/strategic-reports).
 *
 * ИН САҲИФА ДАШБОРД НЕСТ. /rector/dashboard "имрӯз чӣ шуд" мегӯяд,
 * /rector/performance "ин семестр чаро" мегӯяд (root-cause, drill то
 * донишҷӯи мушаххас). Ин ҷо саволи ягона: "донишгоҳ дар тӯли солҳо дар
 * кадом самт ҳаракат мекунад, ва оё мо ба ҳадафҳои стратегӣ мерасем?"
 * Ҳамааш аз рӯи academic_year (на семестр), се сатҳи муқоиса
 * (Факултет→Кафедра→Гурӯҳ), ҳадафҳои воқеии дар strategic_targets
 * сабтшуда (Ректор метавонад инҷо таъин кунад — ин воқеан вазифаи ӯст),
 * ва тадқиқоти омӯзгорон (teacher_publications) — маълумоте, ки то ин
 * ҷо дар ягон саҳифаи дигар истифода нашуда буд.
 *
 * Ягон AI card нест. Ягон блок аз Dashboard/Performance copy нашудааст —
 * компонентҳои визуалӣ (StrategicUI.tsx) пурра нав сохта шудаанд.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  LineChart as LineChartIcon, Printer, Download, Target, TrendingUp,
  Building2, FlaskConical, AlertTriangle, Settings2, Plus, Trash2, ShieldAlert,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ReportSection, ScorecardTile, YoyDelta, RagDot, PRIMARY, type RagTone } from "./strategic/StrategicUI";
import { useStrategicIntelligence, METRIC_LABEL, type ScopedYearMetrics } from "./strategic/useStrategicIntelligence";

type GrowthScope = "faculty" | "department" | "group";

function fmtYear(y: string) { return y; }

function buildNarrative(uy: ReturnType<typeof useStrategicIntelligence>["universityByYear"]): string {
  if (uy.length < 2) return "Барои таҳлили мукаммали тамоюл дар ин система маълумоти якчанд соли таҳсилӣ лозим аст; ҳозир танҳо як соли таҳсилии дорои натиҷа мавҷуд аст.";
  const curr = uy[uy.length - 1], prev = uy[uy.length - 2];
  const parts: string[] = [];
  if (curr.activeCount != null && prev.activeCount != null) {
    const d = curr.activeCount - prev.activeCount;
    parts.push(d === 0 ? "шумораи донишҷӯёни фаъол устувор монд" : `шумораи донишҷӯёни фаъол ${d > 0 ? "аз " + prev.activeCount + " ба " + curr.activeCount + " афзоиш ёфт" : "аз " + prev.activeCount + " ба " + curr.activeCount + " коҳиш ёфт"}`);
  }
  if (curr.avgScore != null && prev.avgScore != null) {
    const d = +(curr.avgScore - prev.avgScore).toFixed(1);
    parts.push(`балли миёнаи таълимӣ ${d > 0 ? `${d} хол баланд шуд` : d < 0 ? `${Math.abs(d)} хол паст шуд` : "тағйир наёфт"}`);
  }
  if (curr.collectionRate != null && prev.collectionRate != null) {
    const d = curr.collectionRate - prev.collectionRate;
    parts.push(`сатҳи ҷамъоварии молиявӣ ${d > 0 ? `${d} % беҳтар шуд` : d < 0 ? `${Math.abs(d)} % бадтар шуд` : "устувор монд"}`);
  }
  return `Дар давоми соли таҳсилии ${curr.yearName} нисбат ба ${prev.yearName}, ${parts.join("; ")}.`;
}

export default function RectorStrategicReportsPage() {
  const navigate = useNavigate();
  const d = useStrategicIntelligence();
  const [growthScope, setGrowthScope] = useState<GrowthScope>("faculty");
  const [busy, setBusy] = useState(false);

  const targetFor = (metric: string, scopeType: "university" | "faculty" | "department", facultyId: string | null, yearId: string, departmentId: string | null = null) =>
    d.targets.find(t => t.metric_key === metric && t.scope_type === scopeType && t.faculty_id === facultyId && t.department_id === departmentId && t.academic_year_id === yearId)?.target_value ?? null;

  const currentYear = d.currentYear;
  const uy = d.universityByYear;
  const latest = uy[uy.length - 1] ?? null;
  const prevY = uy[uy.length - 2] ?? null;

  const narrative = useMemo(() => buildNarrative(uy), [uy]);

  const scopeData: ScopedYearMetrics[] = growthScope === "faculty" ? d.facultyByYear : growthScope === "department" ? d.departmentByYear : d.groupCurrentYear;
  const growthRows = useMemo(() => {
    if (growthScope === "group") {
      return d.groupCurrentYear.map(g => ({ scopeId: g.scopeId, scopeName: g.scopeName, curr: g.avgScore, prev: null as number | null, currActive: g.activeCount, currAttr: g.expelledCount + g.leaveCount }))
        .sort((a, b) => (b.curr ?? -1) - (a.curr ?? -1));
    }
    const byScope = new Map<string, ScopedYearMetrics[]>();
    scopeData.forEach(r => { const arr = byScope.get(r.scopeId) ?? []; arr.push(r); byScope.set(r.scopeId, arr); });
    return [...byScope.entries()].map(([scopeId, rows]) => {
      const sorted = rows.sort((a, b) => a.startDate.localeCompare(b.startDate));
      const c = sorted[sorted.length - 1], p = sorted[sorted.length - 2];
      return { scopeId, scopeName: c?.scopeName ?? "—", curr: c?.avgScore ?? null, prev: p?.avgScore ?? null, currActive: c?.activeCount ?? 0, currAttr: (c?.expelledCount ?? 0) + (c?.leaveCount ?? 0) };
    }).sort((a, b) => ((b.curr ?? -99) - (b.prev ?? -99)) - ((a.curr ?? -99) - (a.prev ?? -99)));
  }, [scopeData, growthScope, d.groupCurrentYear]);

  const [newTarget, setNewTarget] = useState({ metric_key: "avg_score", scope_type: "university" as "university" | "faculty" | "department", faculty_id: "", department_id: "", academic_year_id: "", target_value: "" });
  useEffect(() => {
    if (currentYear && !newTarget.academic_year_id) setNewTarget(t => ({ ...t, academic_year_id: currentYear.id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYear]);
  const handleAddTarget = () => {
    if (!newTarget.target_value || !newTarget.academic_year_id) return;
    d.setTarget.mutate({
      metric_key: newTarget.metric_key, scope_type: newTarget.scope_type,
      faculty_id: newTarget.scope_type === "faculty" ? (newTarget.faculty_id || null) : null,
      department_id: newTarget.scope_type === "department" ? (newTarget.department_id || null) : null,
      academic_year_id: newTarget.academic_year_id, target_value: Number(newTarget.target_value),
    }, {
      onSuccess: () => { toast.success("Ҳадаф сабт шуд"); setNewTarget(t => ({ ...t, target_value: "" })); },
      onError: (e: Error) => toast.error(e.message),
    });
  };

  const handleExportExcel = () => {
    setBusy(true);
    try {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(uy.map(y => ({
        "Соли таҳсилӣ": y.yearName, "Балли миёна": y.avgScore ?? "—", "Фоизи муваффақият": y.passRate ?? "—",
        "Донишҷӯёни фаъол": y.activeCount, "Қабул": y.admittedCount, "Хатм": y.graduatedCount, "Хориҷшавӣ": y.expelledCount, "Рухсатии академӣ": y.leaveCount,
        "Ҷамъоварии молиявӣ (%)": y.collectionRate ?? "—", "Бақия (TJS)": y.totalBalance.toFixed(2), "Нашрияҳо": y.publicationsCount, "Омӯзгорон": y.teacherCount,
      }))), "Вазъи солона");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(growthRows.map(r => ({
        "Ном": r.scopeName, "Соли ҷорӣ": r.curr ?? "—", "Соли гузашта": r.prev ?? "—", "Тағйирот": r.curr != null && r.prev != null ? +(r.curr - r.prev).toFixed(1) : "—",
      }))), `Рушд — ${growthScope === "faculty" ? "Факултетҳо" : growthScope === "department" ? "Кафедраҳо" : "Гурӯҳҳо"}`);
      XLSX.writeFile(wb, `strategic-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } finally { setBusy(false); }
  };

  if (d.isLoading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto space-y-4">
        <Skeleton className="h-8 w-96 rounded-lg" />
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      {/* ── Сарлавҳа ── */}
      <div className="no-print flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Стратегӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <LineChartIcon className="h-5 w-5" style={{ color: PRIMARY }} />Маркази қарорҳои стратегӣ
          </h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ҳисоботи иҷроия барои Шӯрои олимон ва Вазорат — вазъи дарозмуддати донишгоҳ, рушди факултетҳо, ҳадафҳои стратегӣ.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <Printer className="h-3.5 w-3.5" />Чоп
          </button>
          <button onClick={handleExportExcel} disabled={busy} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>
            <Download className="h-3.5 w-3.5" />Excel
          </button>
        </div>
      </div>

      {/* ── Ҷилди иҷроия / Executive Summary ── */}
      <div className="rounded-2xl p-5" style={{ background: "hsl(243 75% 59% / 0.06)", border: "1px solid hsl(243 75% 59% / 0.18)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: PRIMARY }}>Хулосаи иҷроия</p>
        <p className="text-[13.5px] leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>{narrative}</p>
        <p className="text-[10px] mt-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Давраи фарогирӣ: {uy.length > 0 ? `${uy[0].yearName} — ${uy[uy.length - 1].yearName}` : "—"} ({uy.length} соли таҳсилӣ дар система сабт шудааст{uy.length < 5 ? " — барои таҳлили 5-сола маълумоти бештар лозим аст" : ""})
        </p>
      </div>

      {d.targetsTableMissing && (
        <div className="no-print flex items-center gap-2.5 px-4 py-3 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
          <ShieldAlert className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(38 92% 40%)" }} />
          <p className="text-[11.5px]" style={{ color: "hsl(38 92% 34%)" }}>Ҷадвали ҳадафҳои стратегӣ (strategic_targets) ҳанӯз дар пойгоҳи додаҳо фаъол нашудааст. Миграция омода аст — баъд аз татбиқ дар Supabase, ин бахш пурра кор мекунад.</p>
        </div>
      )}

      {/* ── Strategic Scorecard ── */}
      <ReportSection title="Скоркарти стратегӣ" subtitle={latest ? `Соли ҷорӣ: ${latest.yearName}` : undefined} icon={Target}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <ScorecardTile label="Балли миёна" value={latest?.avgScore ?? null} target={currentYear ? targetFor("avg_score", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.avgScore ?? 0)} />
          <ScorecardTile label="Фоизи муваффақият" value={latest?.passRate ?? null} unit="%" target={currentYear ? targetFor("pass_rate", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.passRate ?? 0)} />
          <ScorecardTile label="Донишҷӯёни фаъол" value={latest?.activeCount ?? null} target={currentYear ? targetFor("active_students", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.activeCount)} />
          <ScorecardTile label="Ҷамъоварии молиявӣ" value={latest?.collectionRate ?? null} unit="%" target={currentYear ? targetFor("collection_rate", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.collectionRate ?? 0)} />
          <ScorecardTile label="Фарсоиш (хориҷ+рухсатӣ)" value={latest && latest.activeCount + latest.expelledCount + latest.leaveCount > 0 ? Math.round((latest.expelledCount + latest.leaveCount) / (latest.activeCount + latest.expelledCount + latest.leaveCount) * 100) : null} unit="%"
            target={currentYear ? targetFor("attrition_rate", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.activeCount + y.expelledCount + y.leaveCount > 0 ? Math.round((y.expelledCount + y.leaveCount) / (y.activeCount + y.expelledCount + y.leaveCount) * 100) : 0)} higherIsBetter={false} />
          <ScorecardTile label="Нашрияҳои илмӣ" value={latest?.publicationsCount ?? null} target={currentYear ? targetFor("publications", "university", null, currentYear.id) : null} trendValues={uy.map(y => y.publicationsCount)} />
        </div>
      </ReportSection>

      {/* ── Вазъи солона (тамоми таърих) ── */}
      <ReportSection title="Вазъи донишгоҳ аз рӯи соли таҳсилӣ" subtitle="Тамоми таърихи дар система мавҷуда" icon={TrendingUp}>
        {uy.length === 0 ? <p className="text-center py-10 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1.5px solid hsl(var(--border))" }}>
                  {["Соли таҳсилӣ", "Балли миёна", "Муваффақият", "Фаъол", "Қабул", "Хатм", "Хориҷ", "Рухсатӣ", "Ҷамъоварӣ", "Нашрия", "Омӯзгор"].map(h => (
                    <th key={h} className="text-left text-[10px] font-bold uppercase tracking-wide py-2 px-3" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {uy.map((y, i) => (
                  <tr key={y.yearId} style={{ borderTop: "1px solid hsl(var(--border)/0.5)", background: y.isCurrent ? "hsl(243 75% 59% / 0.05)" : undefined }}>
                    <td className="py-2.5 px-3 text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{fmtYear(y.yearName)}{y.isCurrent && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>ҶОРӢ</span>}</td>
                    <td className="py-2.5 px-3 text-[12px]"><span className="font-semibold">{y.avgScore ?? "—"}</span>{i > 0 && <span className="ml-1.5"><YoyDelta curr={y.avgScore} prev={uy[i - 1].avgScore} /></span>}</td>
                    <td className="py-2.5 px-3 text-[12px]"><span className="font-semibold">{y.passRate != null ? `${y.passRate}%` : "—"}</span>{i > 0 && <span className="ml-1.5"><YoyDelta curr={y.passRate} prev={uy[i - 1].passRate} unit="%" /></span>}</td>
                    <td className="py-2.5 px-3 text-[12px] font-semibold">{y.activeCount}</td>
                    <td className="py-2.5 px-3 text-[12px]" style={{ color: "hsl(160 84% 30%)" }}>{y.admittedCount}</td>
                    <td className="py-2.5 px-3 text-[12px]" style={{ color: PRIMARY }}>{y.graduatedCount}</td>
                    <td className="py-2.5 px-3 text-[12px]" style={{ color: y.expelledCount > 0 ? "hsl(0 84% 48%)" : "hsl(var(--foreground))" }}>{y.expelledCount}</td>
                    <td className="py-2.5 px-3 text-[12px]" style={{ color: "hsl(38 92% 40%)" }}>{y.leaveCount}</td>
                    <td className="py-2.5 px-3 text-[12px] font-semibold">{y.collectionRate != null ? `${y.collectionRate}%` : "—"}</td>
                    <td className="py-2.5 px-3 text-[12px]">{y.publicationsCount}</td>
                    <td className="py-2.5 px-3 text-[12px]">{y.teacherCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ReportSection>

      {/* ── Рушд ва ақибмонӣ ── */}
      <ReportSection title="Рушд ва ақибмонии воҳидҳо" subtitle="Кадом воҳид рушд кард, кадомаш ба таваҷҷуҳ ниёз дорад" icon={Building2}
        actions={
          <div className="no-print flex items-center gap-1 p-1 rounded-xl" style={{ background: "hsl(var(--muted)/0.6)" }}>
            {([["faculty", "Факултет"], ["department", "Кафедра"], ["group", "Гурӯҳ"]] as [GrowthScope, string][]).map(([k, l]) => (
              <button key={k} onClick={() => setGrowthScope(k)} className="px-3 py-1.5 rounded-lg text-[11.5px] font-semibold transition-all"
                style={growthScope === k ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 4px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>{l}</button>
            ))}
          </div>
        }>
        {growthRows.length === 0 ? <p className="text-center py-10 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p> : (
          <>
            {growthScope === "group" && <p className="text-[11px] mb-3 italic" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ бо як кохорти қабул алоқаманд аст — муқоисаи солона имконнопазир, аз ин рӯ рейтинги соли ҷорӣ нишон дода шудааст.</p>}
            <div className="space-y-1">
              {growthRows.map((r, i) => {
                const delta = r.curr != null && r.prev != null ? +(r.curr - r.prev).toFixed(1) : null;
                const tone: RagTone = delta == null ? "neutral" : delta > 2 ? "good" : delta < -2 ? "critical" : "warning";
                return (
                  <div key={r.scopeId} className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.4)] cursor-pointer"
                    onClick={() => growthScope === "faculty" && navigate(`/rector/faculties/${r.scopeId}`)}>
                    <span className="text-[11px] font-black w-5 text-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</span>
                    <RagDot tone={tone} />
                    <span className="flex-1 text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.scopeName}</span>
                    <span className="text-[11px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.currActive} фаъол · {r.currAttr} хориҷ/рухсатӣ</span>
                    <span className="w-16 text-right text-[13px] font-black tabular-nums flex-shrink-0" style={{ color: "hsl(var(--foreground))" }}>{r.curr ?? "—"}</span>
                    <span className="w-20 flex-shrink-0 text-right">{r.prev != null ? <YoyDelta curr={r.curr} prev={r.prev} /> : <span className="text-[10px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>соли аввал</span>}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </ReportSection>

      {/* ── Тадқиқот ва идоракунӣ ── */}
      <ReportSection title="Тадқиқот ва фаъолияти илмии омӯзгорон" icon={FlaskConical}>
        {!d.hasResearchData ? (
          <p className="text-center py-10 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар система ҳанӯз ягон нашрияи илмии омӯзгорон сабт нашудааст.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {uy.slice(-4).map(y => (
              <div key={y.yearId} className="text-center p-3 rounded-xl" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                <p className="text-[18px] font-black" style={{ color: "hsl(var(--foreground))" }}>{y.publicationsCount}</p>
                <p className="text-[10px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{y.yearName}</p>
              </div>
            ))}
          </div>
        )}
      </ReportSection>

      {/* ── Идоракунии ҳадафҳои стратегӣ (rector-only) ── */}
      <ReportSection title="Идоракунии ҳадафҳои стратегӣ" subtitle="Ректор метавонад ҳадафи ҳар нишондиҳандаро барои соли таҳсилӣ таъин кунад" icon={Settings2}>
        <div className="no-print flex flex-wrap items-end gap-2 mb-4 p-3 rounded-xl" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
          <div>
            <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Нишондиҳанда</p>
            <Select value={newTarget.metric_key} onValueChange={v => setNewTarget(t => ({ ...t, metric_key: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[11.5px] w-[190px]"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(METRIC_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Доира</p>
            <Select value={newTarget.scope_type} onValueChange={v => setNewTarget(t => ({ ...t, scope_type: v as "university" | "faculty" | "department" }))}>
              <SelectTrigger className="h-9 rounded-lg text-[11.5px] w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="university">Донишгоҳ</SelectItem><SelectItem value="faculty">Факултет</SelectItem><SelectItem value="department">Кафедра</SelectItem></SelectContent>
            </Select>
          </div>
          {newTarget.scope_type === "faculty" && (
            <div>
              <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет</p>
              <Select value={newTarget.faculty_id} onValueChange={v => setNewTarget(t => ({ ...t, faculty_id: v }))}>
                <SelectTrigger className="h-9 rounded-lg text-[11.5px] w-[180px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{d.faculties.map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {newTarget.scope_type === "department" && (
            <div>
              <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</p>
              <Select value={newTarget.department_id} onValueChange={v => setNewTarget(t => ({ ...t, department_id: v }))}>
                <SelectTrigger className="h-9 rounded-lg text-[11.5px] w-[180px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{d.departments.map(dep => <SelectItem key={dep.id} value={dep.id}>{dep.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div>
            <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Соли таҳсилӣ</p>
            <Select value={newTarget.academic_year_id} onValueChange={v => setNewTarget(t => ({ ...t, academic_year_id: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[11.5px] w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>{d.academicYears.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Қиймат</p>
            <input type="number" value={newTarget.target_value} onChange={e => setNewTarget(t => ({ ...t, target_value: e.target.value }))}
              className="h-9 px-3 w-24 rounded-lg text-[12px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <button onClick={handleAddTarget} disabled={d.setTarget.isPending || !newTarget.target_value} className="h-9 px-3.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>
            <Plus className="h-3.5 w-3.5" />Сабт
          </button>
        </div>
        {d.targets.length === 0 ? (
          <p className="text-center py-6 text-[12px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ҳадаф таъин нашудааст</p>
        ) : (
          <div className="space-y-1">
            {d.targets.map(t => (
              <div key={t.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "hsl(var(--background))" }}>
                <span className="text-[12px] font-semibold flex-1">{METRIC_LABEL[t.metric_key] ?? t.metric_key}</span>
                <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {t.scope_type === "university" ? "Донишгоҳ" : t.scope_type === "department" ? (d.departments.find(dep => dep.id === t.department_id)?.name_tg ?? "—") : (d.faculties.find(f => f.id === t.faculty_id)?.name_tg ?? "—")}
                </span>
                <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{d.academicYears.find(y => y.id === t.academic_year_id)?.name}</span>
                <span className="text-[13px] font-black" style={{ color: PRIMARY }}>{t.target_value}</span>
                <button onClick={() => d.deleteTarget.mutate(t.id)} className="no-print h-6 w-6 rounded-md flex items-center justify-center hover:bg-[hsl(0_84%_60%/0.1)]"><Trash2 className="h-3 w-3" style={{ color: "hsl(0 84% 48%)" }} /></button>
              </div>
            ))}
          </div>
        )}
      </ReportSection>

      {/* ── Феҳристи хатари стратегӣ (кӯтоҳ) ── */}
      {latest && latest.activeCount > 0 && (latest.expelledCount + latest.leaveCount) / Math.max(1, latest.activeCount) > 0.1 && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl" style={{ background: "hsl(0 84% 60% / 0.08)", border: "1px solid hsl(0 84% 60% / 0.2)" }}>
          <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(0 84% 48%)" }} />
          <p className="text-[11.5px]" style={{ color: "hsl(0 84% 40%)" }}>Фарсоиши умумидонишгоҳӣ ({latest.expelledCount + latest.leaveCount} донишҷӯ) аз 10%-и контингенти фаъол зиёдтар аст — ба таваҷҷуҳи стратегӣ ниёз дорад.</p>
        </div>
      )}

      <div className="no-print flex items-center justify-between pt-2" style={{ borderTop: "1px solid hsl(var(--border))" }}>
        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маркази қарорҳои стратегӣ · SMART UMS · Тавлид шуд: {new Date().toLocaleString("tg-TJ")}</p>
        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{prevY ? `Муқоиса бо: ${prevY.yearName}` : ""}</p>
      </div>
    </div>
  );
}
