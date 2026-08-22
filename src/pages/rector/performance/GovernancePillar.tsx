import { useMemo } from "react";
import { ScrollText, ClipboardList, Clock, AlertTriangle, ExternalLink } from "lucide-react";
import { KpiCard, EmptyState, SectionPanel, RankRow } from "./primitives";
import { PillarHealth, AlertItem } from "./types";
import { daysSince } from "./helpers";
import type { PerformanceData } from "./usePerformanceData";

const PENDING_STATUSES = new Set(["draft", "submitted", "under_review", "pending", "not_submitted"]);
const ORDER_TYPE_LABEL: Record<string, string> = {
  admission: "Қабул", enroll: "Қабул",
  expulsion: "Хориҷкунӣ", expel: "Хориҷкунӣ",
  transfer: "Интиқол",
  academic_leave: "Рухсатии академӣ",
  graduation: "Хатм", graduate: "Хатм",
  reinstatement: "Барқарорсозӣ", reinstate: "Барқарорсозӣ",
  other: "Дигар",
};
const AGING_WARN = 7, AGING_CRITICAL = 14;

interface PendingByFaculty { id: string; name: string; orderCount: number; curriculumCount: number; oldestDays: number | null; types: Record<string, number> }

function computeGovernance(d: PerformanceData) {
  const pendingOrders = d.studentOrders.filter(o => PENDING_STATUSES.has(o.status));
  const pendingCurricula = d.curriculumPlans.filter(c => c.status === "draft");
  const turnarounds: number[] = [];
  d.studentOrders.forEach(o => {
    if (o.order_date && o.issued_at) {
      const days = Math.round((new Date(o.issued_at).getTime() - new Date(o.order_date).getTime()) / (24 * 3600 * 1000));
      if (days >= 0) turnarounds.push(days);
    }
  });
  const avgTurnaround = turnarounds.length ? Math.round(turnarounds.reduce((a, x) => a + x, 0) / turnarounds.length) : null;

  const byFaculty = new Map<string, PendingByFaculty>();
  const ensure = (id: string, name: string) => {
    if (!byFaculty.has(id)) byFaculty.set(id, { id, name, orderCount: 0, curriculumCount: 0, oldestDays: null, types: {} });
    return byFaculty.get(id)!;
  };
  (d.org?.faculties ?? []).forEach(f => ensure(f.id, f.name_tg));
  pendingOrders.forEach(o => {
    const student = d.studentMap.get(o.student_id);
    if (!student) return;
    const faculty = d.org?.faculties.find(f => f.id === student.faculty_id);
    if (!faculty) return;
    const b = ensure(faculty.id, faculty.name_tg);
    b.orderCount++;
    const label = ORDER_TYPE_LABEL[o.order_type] ?? o.order_type;
    b.types[label] = (b.types[label] ?? 0) + 1;
    const age = daysSince(o.order_date);
    if (age != null && (b.oldestDays == null || age > b.oldestDays)) b.oldestDays = age;
  });
  pendingCurricula.forEach(c => {
    const faculty = d.org?.faculties.find(f => f.id === c.faculty_id);
    if (!faculty) return;
    const b = ensure(faculty.id, faculty.name_tg);
    b.curriculumCount++;
    const age = daysSince(c.created_at);
    if (age != null && (b.oldestDays == null || age > b.oldestDays)) b.oldestDays = age;
  });

  const rows = [...byFaculty.values()].filter(b => b.orderCount > 0 || b.curriculumCount > 0).sort((a, b) => (b.oldestDays ?? 0) - (a.oldestDays ?? 0));
  return { pendingOrders, pendingCurricula, avgTurnaround, rows };
}

export function computeGovernanceHealth(d: PerformanceData): PillarHealth {
  const { pendingOrders, pendingCurricula, rows } = computeGovernance(d);
  const total = pendingOrders.length + pendingCurricula.length;
  const aging = rows.filter(r => (r.oldestDays ?? 0) >= AGING_CRITICAL).length;
  return {
    tone: aging > 0 ? "critical" : total > 5 ? "warning" : "good",
    headline: `${total}`,
    sub: aging > 0 ? `${aging} факултет бо дархости кӯҳнашуда (>${AGING_CRITICAL} рӯз)` : "Дар интизори тасдиқ",
  };
}

export function GovernancePillar({ data }: { data: PerformanceData }) {
  const { pendingOrders, pendingCurricula, avgTurnaround, rows } = useMemo(() => computeGovernance(data), [data]);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    rows.forEach(r => {
      if (r.oldestDays != null && r.oldestDays >= AGING_CRITICAL) {
        out.push({ severity: "critical", text: `«${r.name}» — қадимтарин дархост ${r.oldestDays} рӯз дар интизор аст` });
      } else if (r.oldestDays != null && r.oldestDays >= AGING_WARN) {
        out.push({ severity: "warning", text: `«${r.name}» — дархост ${r.oldestDays} рӯз дар интизор аст` });
      }
    });
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [rows]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard icon={ScrollText} label="Фармонҳои дар интизор" value={pendingOrders.length} tone={pendingOrders.length > 0 ? "warning" : "good"} />
        <KpiCard icon={ClipboardList} label="Нақшаҳои тасдиқнашуда" value={pendingCurricula.length} tone={pendingCurricula.length > 0 ? "warning" : "good"} />
        <KpiCard icon={Clock} label="Миёнаи мӯҳлати тасдиқ" value={avgTurnaround != null ? `${avgTurnaround} рӯз` : "—"} tone="neutral" />
        <KpiCard icon={AlertTriangle} label="Кӯҳнашуда (>14 рӯз)" value={rows.filter(r => (r.oldestDays ?? 0) >= AGING_CRITICAL).length} tone={rows.filter(r => (r.oldestDays ?? 0) >= AGING_CRITICAL).length > 0 ? "critical" : "good"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          <SectionPanel title="Навбати тасдиқ аз рӯи факултет" icon={ScrollText} count={rows.length}
            actions={<a href="/rector/orders" className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Кушодани навбат <ExternalLink className="h-3 w-3" /></a>}>
            {rows.length === 0 ? <EmptyState text="Ҳама фармонҳо ва нақшаҳо тасдиқ шудаанд" /> : (
              <div className="space-y-1.5">
                {rows.map((r, i) => (
                  <RankRow key={r.id} rank={i + 1} onClick={() => window.open("/rector/orders", "_self")}
                    title={r.name}
                    subtitle={`${r.orderCount} фармон${r.curriculumCount ? ` · ${r.curriculumCount} нақша` : ""} · ${Object.entries(r.types).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(", ")}`}
                    score={r.oldestDays} scoreSuffix=" рӯз"
                    meterTone={r.oldestDays != null && r.oldestDays >= AGING_CRITICAL ? "critical" : r.oldestDays != null && r.oldestDays >= AGING_WARN ? "warning" : "good"} />
                ))}
              </div>
            )}
          </SectionPanel>
        </div>
        <div className="space-y-5">
          <SectionPanel title="Огоҳиномаҳо" icon={AlertTriangle} count={alerts.length}>
            {alerts.length === 0 ? <EmptyState text="Ягон огоҳинома нест" /> : (
              <div className="space-y-1">
                {alerts.map((a, i) => (
                  <div key={i} className="flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl">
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
