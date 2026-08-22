import { useState, useMemo } from "react";
import { Wallet, TrendingDown, AlertTriangle, FileWarning, Building2, ExternalLink } from "lucide-react";
import { KpiCard, EmptyState, SectionPanel, RankRow, TrendCard, Breadcrumb } from "./primitives";
import { PillarHealth, AlertItem, Drill } from "./types";
import { fmtMoney } from "./helpers";
import type { PerformanceData } from "./usePerformanceData";

interface FacultyFinance {
  id: string; name: string; contracted: number; paid: number; balance: number; collectionRate: number | null; contractCount: number;
}

function computeFacultyFinance(d: PerformanceData): FacultyFinance[] {
  if (!d.org) return [];
  return d.org.faculties.map(f => {
    const studentIds = new Set(d.org!.students.filter(s => s.faculty_id === f.id).map(s => s.id));
    const rows = d.contracts.filter(c => studentIds.has(c.student_id));
    const contracted = rows.reduce((a, c) => a + Number(c.amount || 0), 0);
    const paid = rows.reduce((a, c) => a + Number(c.paid_amount || 0), 0);
    const balance = rows.reduce((a, c) => a + Number(c.balance_amount || 0), 0);
    return {
      id: f.id, name: f.name_tg, contracted, paid, balance, contractCount: rows.length,
      collectionRate: contracted > 0 ? Math.round((paid / contracted) * 100) : null,
    };
  }).sort((a, b) => b.balance - a.balance);
}

export function computeFinanceHealth(d: PerformanceData): PillarHealth {
  const contracted = d.contracts.reduce((a, c) => a + Number(c.amount || 0), 0);
  const paid = d.contracts.reduce((a, c) => a + Number(c.paid_amount || 0), 0);
  const rate = contracted > 0 ? Math.round((paid / contracted) * 100) : null;
  if (rate == null) return { tone: "neutral", headline: "—", sub: "Маълумот нест" };
  return { tone: rate < 60 ? "critical" : rate < 80 ? "warning" : "good", headline: `${rate}%`, sub: "Фоизи ситонии маблағ" };
}

export function FinancePillar({ data }: { data: PerformanceData }) {
  const [drill, setDrill] = useState<Drill>({ level: "university" });

  const facultyPerf = useMemo(() => computeFacultyFinance(data), [data]);
  const currentFaculty = drill.facultyId ? data.org?.faculties.find(f => f.id === drill.facultyId) : undefined;
  const currentFacultyPerf = drill.facultyId ? facultyPerf.find(f => f.id === drill.facultyId) : undefined;

  const totalContracted = data.contracts.reduce((a, c) => a + Number(c.amount || 0), 0);
  const totalPaid = data.contracts.reduce((a, c) => a + Number(c.paid_amount || 0), 0);
  const totalBalance = data.contracts.reduce((a, c) => a + Number(c.balance_amount || 0), 0);
  const collectionRate = totalContracted > 0 ? Math.round((totalPaid / totalContracted) * 100) : null;
  const notSubmitted = data.contracts.filter(c => c.status === "not_submitted").length;

  const yearTrend = useMemo(() => {
    return data.academicYears.map((y, i) => {
      const rows = data.contracts.filter(c => c.academic_year_id === y.id);
      const contracted = rows.reduce((a, c) => a + Number(c.amount || 0), 0);
      const paid = rows.reduce((a, c) => a + Number(c.paid_amount || 0), 0);
      return { x: i, label: y.name, value: contracted > 0 ? Math.round((paid / contracted) * 100) : 0 };
    }).filter(p => p.value > 0);
  }, [data.academicYears, data.contracts]);
  const trendChartData = useMemo(() => yearTrend.map(p => ({ label: p.label, value: p.value, forecast: null })), [yearTrend]);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    if (drill.level === "university") {
      facultyPerf.forEach(f => {
        if (f.collectionRate != null && f.collectionRate < 60 && f.contracted > 0) {
          out.push({ severity: "critical", text: `«${f.name}» — фоизи ситонӣ танҳо ${f.collectionRate}% (бақия ${fmtMoney(f.balance)})`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
        }
      });
      if (notSubmitted > 0) out.push({ severity: "warning", text: `${notSubmitted} шартнома ҳанӯз пешниҳод нашудааст` });
      if (yearTrend.length >= 2) {
        const diff = yearTrend[yearTrend.length - 1].value - yearTrend[yearTrend.length - 2].value;
        if (diff <= -10) out.push({ severity: "warning", text: `Фоизи ситонӣ нисбат ба соли гузашта ${Math.abs(diff)}% поин рафтааст` });
      }
    }
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [drill, facultyPerf, notSubmitted, yearTrend]);

  return (
    <div className="space-y-5">
      <Breadcrumb items={[
        { label: "Донишгоҳ", active: drill.level === "university", onClick: () => setDrill({ level: "university" }) },
        ...(currentFaculty ? [{ label: currentFaculty.name_tg, active: true }] : []),
      ]} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {drill.level === "university" ? (
          <>
            <KpiCard icon={Wallet} label="Шартномашуда" value={fmtMoney(totalContracted)} tone="neutral" />
            <KpiCard icon={TrendingDown} label="Фоизи ситонӣ" value={collectionRate != null ? `${collectionRate}%` : "—"} tone={collectionRate != null && collectionRate < 60 ? "critical" : "good"} />
            <KpiCard icon={AlertTriangle} label="Бақияи умумӣ" value={fmtMoney(totalBalance)} tone={totalBalance > 0 ? "warning" : "good"} />
            <KpiCard icon={FileWarning} label="Пешниҳоднашуда" value={notSubmitted} tone={notSubmitted > 0 ? "warning" : "good"} />
          </>
        ) : currentFacultyPerf && (
          <>
            <KpiCard icon={Wallet} label="Шартномашуда" value={fmtMoney(currentFacultyPerf.contracted)} tone="neutral" />
            <KpiCard icon={TrendingDown} label="Фоизи ситонӣ" value={currentFacultyPerf.collectionRate != null ? `${currentFacultyPerf.collectionRate}%` : "—"} tone={currentFacultyPerf.collectionRate != null && currentFacultyPerf.collectionRate < 60 ? "critical" : "good"} />
            <KpiCard icon={AlertTriangle} label="Бақия" value={fmtMoney(currentFacultyPerf.balance)} tone={currentFacultyPerf.balance > 0 ? "warning" : "good"} />
            <KpiCard icon={Wallet} label="Шумораи шартнома" value={currentFacultyPerf.contractCount} tone="neutral" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {drill.level === "university" && (
            <>
              <TrendCard title="Фоизи ситонии маблағ аз рӯи соли таҳсил" data={trendChartData} hasForecast={false} valueLabel="Фоизи ситонӣ" />
              <SectionPanel title="Консентратсияи бақия аз рӯи факултет" icon={Building2} count={facultyPerf.length}
                actions={<a href="/rector/contracts" className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Ҳамаи шартномаҳо <ExternalLink className="h-3 w-3" /></a>}>
                {facultyPerf.length === 0 ? <EmptyState text="Маълумот нест" /> : (
                  <div className="space-y-1.5">
                    {facultyPerf.map((f, i) => (
                      <RankRow key={f.id} rank={i + 1} onClick={() => setDrill({ level: "faculty", facultyId: f.id })}
                        title={f.name} subtitle={`${f.contractCount} шартнома · бақия ${fmtMoney(f.balance)}`}
                        score={f.collectionRate} scoreSuffix="%" meterTone={f.collectionRate != null && f.collectionRate < 60 ? "critical" : "good"} />
                    ))}
                  </div>
                )}
              </SectionPanel>
            </>
          )}
          {drill.level === "faculty" && currentFaculty && (
            <SectionPanel title="Тафсилот" icon={Wallet}
              actions={<a href="/rector/contracts" className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Рӯйхати пурраи шартномаҳо <ExternalLink className="h-3 w-3" /></a>}>
              <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                Рӯйхати шартномаҳои алоҳида ва қарздорони мушаххаси факултети «{currentFaculty.name_tg}» дар саҳифаи Шартномаҳо дастрас аст.
              </p>
            </SectionPanel>
          )}
        </div>
        <div className="space-y-5">
          <SectionPanel title="Огоҳиномаҳо" icon={AlertTriangle} count={alerts.length}>
            {alerts.length === 0 ? <EmptyState text="Ягон огоҳинома нест" /> : (
              <div className="space-y-1">
                {alerts.map((a, i) => (
                  <div key={i} onClick={a.onClick} className={`flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl ${a.onClick ? "cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]" : ""}`}>
                    <span className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: a.severity === "critical" ? "hsl(0 84% 48%)" : "hsl(38 92% 40%)" }} />
                    <p className="text-[12px] leading-snug flex-1" style={{ color: "hsl(var(--foreground))" }}>{a.text}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionPanel>
        </div>
      </div>
    </div>
  );
}
