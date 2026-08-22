import { useState, useMemo } from "react";
import { GraduationCap, UserMinus, Wallet, Users, Building2, Layers } from "lucide-react";
import { KpiCard, EmptyState, SectionPanel, RankRow, Breadcrumb } from "./primitives";
import { PillarHealth, AlertItem, Drill } from "./types";
import type { PerformanceData } from "./usePerformanceData";

const STATUS_LABEL: Record<string, string> = { active: "Фаъол", academic_leave: "Рухсатии академӣ", expelled: "Хориҷшуда", graduated: "Хатмкарда", transferred: "Интиқолшуда" };

interface FacultyEnrollment {
  id: string; name: string; total: number; active: number; expelled: number; graduated: number; academicLeave: number;
  attritionRate: number | null; contractShare: number | null;
}

function computeFacultyEnrollment(d: PerformanceData): FacultyEnrollment[] {
  if (!d.org) return [];
  return d.org.faculties.map(f => {
    const students = d.org!.students.filter(s => s.faculty_id === f.id);
    const total = students.length;
    const active = students.filter(s => s.status === "active").length;
    const expelled = students.filter(s => s.status === "expelled").length;
    const graduated = students.filter(s => s.status === "graduated").length;
    const academicLeave = students.filter(s => s.status === "academic_leave").length;
    const contract = students.filter(s => s.funding_type === "contract").length;
    return {
      id: f.id, name: f.name_tg, total, active, expelled, graduated, academicLeave,
      attritionRate: total ? Math.round((expelled / total) * 100) : null,
      contractShare: total ? Math.round((contract / total) * 100) : null,
    };
  }).sort((a, b) => (b.attritionRate ?? -1) - (a.attritionRate ?? -1));
}

export function computeEnrollmentHealth(d: PerformanceData): PillarHealth {
  const faculties = computeFacultyEnrollment(d);
  const totalStudents = d.org?.students.length ?? 0;
  const expelled = d.org?.students.filter(s => s.status === "expelled").length ?? 0;
  const rate = totalStudents ? Math.round((expelled / totalStudents) * 100) : null;
  const worst = faculties.filter(f => f.attritionRate != null && f.attritionRate > 10).length;
  if (rate == null) return { tone: "neutral", headline: "—", sub: "Маълумот нест" };
  return {
    tone: worst > 0 ? "warning" : "good",
    headline: `${totalStudents}`,
    sub: worst > 0 ? `${worst} факултет бо хориҷшавии баланд` : "Нигоҳдорӣ мӯътадил",
  };
}

export function EnrollmentPillar({ data }: { data: PerformanceData }) {
  const [drill, setDrill] = useState<Drill>({ level: "university" });

  const facultyPerf = useMemo(() => computeFacultyEnrollment(data), [data]);
  const currentFaculty = drill.facultyId ? data.org?.faculties.find(f => f.id === drill.facultyId) : undefined;
  const currentFacultyPerf = drill.facultyId ? facultyPerf.find(f => f.id === drill.facultyId) : undefined;

  const totalStudents = data.org?.students.length ?? 0;
  const statusCounts = useMemo(() => {
    const m: Record<string, number> = { active: 0, academic_leave: 0, expelled: 0, graduated: 0, transferred: 0 };
    (data.org?.students ?? []).forEach(s => { m[s.status] = (m[s.status] ?? 0) + 1; });
    return m;
  }, [data.org]);
  const contractShare = totalStudents ? Math.round(((data.org?.students.filter(s => s.funding_type === "contract").length ?? 0) / totalStudents) * 100) : null;

  const cohortRows = useMemo(() => {
    const scope = drill.level === "faculty" && drill.facultyId
      ? (data.org?.students ?? []).filter(s => s.faculty_id === drill.facultyId)
      : (data.org?.students ?? []);
    const byYear = new Map<number, { active: number; academic_leave: number; expelled: number; graduated: number; transferred: number; total: number }>();
    scope.forEach(s => {
      const b = byYear.get(s.admission_year) ?? { active: 0, academic_leave: 0, expelled: 0, graduated: 0, transferred: 0, total: 0 };
      b.total++; (b as Record<string, number>)[s.status] = ((b as Record<string, number>)[s.status] ?? 0) + 1;
      byYear.set(s.admission_year, b);
    });
    return [...byYear.entries()].sort((a, b) => b[0] - a[0]).slice(0, 7);
  }, [drill, data.org]);

  const admissionThisYear = useMemo(() => {
    const years = [...new Set((data.org?.students ?? []).map(s => s.admission_year))].sort((a, b) => b - a);
    return years.slice(0, 2);
  }, [data.org]);
  const admissionDelta = useMemo(() => {
    if (admissionThisYear.length < 2) return null;
    const [curr, prev] = admissionThisYear;
    const currCount = (data.org?.students ?? []).filter(s => s.admission_year === curr).length;
    const prevCount = (data.org?.students ?? []).filter(s => s.admission_year === prev).length;
    if (!prevCount) return null;
    return Math.round(((currCount - prevCount) / prevCount) * 100);
  }, [admissionThisYear, data.org]);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    facultyPerf.forEach(f => {
      if (f.attritionRate != null && f.attritionRate > 10) {
        out.push({ severity: f.attritionRate > 20 ? "critical" : "warning", text: `«${f.name}» — сатҳи хориҷшавӣ ${f.attritionRate}%`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
      }
    });
    if (admissionDelta != null && admissionDelta <= -15) out.push({ severity: "warning", text: `Қабули соли ${admissionThisYear[0]} нисбат ба ${admissionThisYear[1]} ${Math.abs(admissionDelta)}% коҳиш ёфтааст` });
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [facultyPerf, admissionDelta, admissionThisYear]);

  const rootCause = useMemo(() => {
    if (drill.level !== "faculty" || !currentFacultyPerf) return null;
    const uniAttrition = totalStudents ? Math.round((statusCounts.expelled / totalStudents) * 100) : null;
    if (currentFacultyPerf.attritionRate == null || uniAttrition == null) return null;
    const diff = currentFacultyPerf.attritionRate - uniAttrition;
    if (Math.abs(diff) < 2) return "Сатҳи хориҷшавӣ дар доираи миёнаи донишгоҳ қарор дорад.";
    return `Сатҳи хориҷшавӣ нисбат ба миёнаи донишгоҳ ${diff > 0 ? "+" : ""}${diff}% — тавсия: бо «Хатари таҳсилӣ» ва «Академӣ» муқоиса кунед, то сабаби решагиро муайян кунед.`;
  }, [drill.level, currentFacultyPerf, totalStudents, statusCounts]);

  return (
    <div className="space-y-5">
      <Breadcrumb items={[
        { label: "Донишгоҳ", active: drill.level === "university", onClick: () => setDrill({ level: "university" }) },
        ...(currentFaculty ? [{ label: currentFaculty.name_tg, active: true }] : []),
      ]} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {drill.level === "university" ? (
          <>
            <KpiCard icon={Users} label="Донишҷӯёни фаъол" value={statusCounts.active} tone="neutral" hint={`аз ${totalStudents} ҷамъ`} />
            <KpiCard icon={GraduationCap} label="Қабули соли охир" value={admissionThisYear[0] ? (data.org?.students.filter(s => s.admission_year === admissionThisYear[0]).length ?? 0) : "—"}
              tone={admissionDelta != null && admissionDelta < 0 ? "warning" : "good"} hint={admissionDelta != null ? `${admissionDelta > 0 ? "+" : ""}${admissionDelta}% нисбат ба соли гузашта` : undefined} />
            <KpiCard icon={UserMinus} label="Хориҷшудагон" value={statusCounts.expelled} tone={statusCounts.expelled > 0 ? "warning" : "good"} hint={`${totalStudents ? Math.round((statusCounts.expelled / totalStudents) * 100) : 0}% аз ҷамъ`} />
            <KpiCard icon={Wallet} label="Саҳми шартномавӣ" value={contractShare != null ? `${contractShare}%` : "—"} tone="neutral" />
          </>
        ) : currentFacultyPerf && (
          <>
            <KpiCard icon={Users} label="Донишҷӯён" value={currentFacultyPerf.total} tone="neutral" />
            <KpiCard icon={GraduationCap} label="Хатмкарда" value={currentFacultyPerf.graduated} tone="neutral" />
            <KpiCard icon={UserMinus} label="Сатҳи хориҷшавӣ" value={currentFacultyPerf.attritionRate != null ? `${currentFacultyPerf.attritionRate}%` : "—"} tone={currentFacultyPerf.attritionRate != null && currentFacultyPerf.attritionRate > 10 ? "critical" : "good"} />
            <KpiCard icon={Wallet} label="Саҳми шартномавӣ" value={currentFacultyPerf.contractShare != null ? `${currentFacultyPerf.contractShare}%` : "—"} tone="neutral" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {drill.level === "university" && (
            <SectionPanel title="Сатҳи хориҷшавӣ аз рӯи факултет" icon={Building2} count={facultyPerf.length}>
              {facultyPerf.length === 0 ? <EmptyState text="Маълумот нест" /> : (
                <div className="space-y-1.5">
                  {facultyPerf.map((f, i) => (
                    <RankRow key={f.id} rank={i + 1} onClick={() => setDrill({ level: "faculty", facultyId: f.id })}
                      title={f.name} subtitle={`${f.total} донишҷӯ · ${f.graduated} хатмкарда`}
                      score={f.attritionRate != null ? f.attritionRate : null} scoreSuffix="%"
                      pct={f.contractShare} pctLabel="шартномавӣ"
                      meterTone={f.attritionRate != null && f.attritionRate > 10 ? "critical" : "good"} />
                  ))}
                </div>
              )}
            </SectionPanel>
          )}
          <SectionPanel title="Тақсимоти когорта аз рӯи соли қабул" icon={Layers} count={cohortRows.length}>
            {cohortRows.length === 0 ? <EmptyState text="Маълумот нест" /> : (
              <div className="space-y-2.5">
                {cohortRows.map(([year, b]) => (
                  <div key={year} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{year}</span>
                      <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{b.total} донишҷӯ</span>
                    </div>
                    <div className="h-2.5 rounded-full overflow-hidden flex" style={{ background: "hsl(var(--muted))" }}>
                      {b.active > 0 && <div style={{ width: `${(b.active / b.total) * 100}%`, background: "hsl(217 80% 55%)" }} title={`Фаъол: ${b.active}`} />}
                      {b.graduated > 0 && <div style={{ width: `${(b.graduated / b.total) * 100}%`, background: "hsl(160 84% 39%)" }} title={`Хатм: ${b.graduated}`} />}
                      {b.academic_leave > 0 && <div style={{ width: `${(b.academic_leave / b.total) * 100}%`, background: "hsl(38 92% 50%)" }} title={`Рухсатӣ: ${b.academic_leave}`} />}
                      {b.expelled > 0 && <div style={{ width: `${(b.expelled / b.total) * 100}%`, background: "hsl(0 84% 60%)" }} title={`Хориҷ: ${b.expelled}`} />}
                      {b.transferred > 0 && <div style={{ width: `${(b.transferred / b.total) * 100}%`, background: "hsl(280 60% 55%)" }} title={`Интиқол: ${b.transferred}`} />}
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap gap-3 pt-2">
                  {Object.entries({ active: "hsl(217 80% 55%)", graduated: "hsl(160 84% 39%)", academic_leave: "hsl(38 92% 50%)", expelled: "hsl(0 84% 60%)", transferred: "hsl(280 60% 55%)" }).map(([k, c]) => (
                    <span key={k} className="flex items-center gap-1.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: c }} />{STATUS_LABEL[k]}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </SectionPanel>
        </div>
        <div className="space-y-5">
          {rootCause && (
            <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <h3 className="text-[13px] font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Решаёбии сабаб</h3>
              <p className="text-[12.5px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{rootCause}</p>
            </div>
          )}
          <SectionPanel title="Огоҳиномаҳо" icon={UserMinus} count={alerts.length}>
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
