import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, AlertTriangle, CheckCircle2, Building2, Users, ExternalLink } from "lucide-react";
import { KpiCard, EmptyState, SectionPanel, RankRow, TrendCard, Breadcrumb } from "./primitives";
import { PillarHealth, AlertItem, Drill, RISK_LABEL } from "./types";
import { atRiskCountFor, daysSince } from "./helpers";
import { useGroupMembers } from "./useGroupMembers";
import { initials } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { PerformanceData } from "./usePerformanceData";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

const SEVERITY_LABEL: Record<string, string> = { warning: "Огоҳӣ", probation: "Испытательный", hearing: "Ҷаласаи баррасӣ", expulsion_recommended: "Тавсияи хориҷкунӣ" };

function useDisciplineSummary() {
  const { data: cases = [] } = useQuery({
    queryKey: ["risk-discipline-cases"],
    queryFn: async () => {
      const { data, error } = await fromTable("discipline_cases").select("id, student_id, severity, status, description, created_at").order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as { id: string; student_id: string; severity: string; status: string; description: string; created_at: string }[];
    },
  });
  const open = cases.filter(c => c.status === "open" || c.status === "investigating");
  const studentIds = [...new Set(open.map(c => c.student_id))];
  const { data: students = [] } = useQuery({
    queryKey: ["risk-discipline-students", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => { const { data } = await supabase.from("students").select("id, user_id, student_id_number").in("id", studentIds); return data ?? []; },
  });
  const userIds = students.map(s => s.user_id);
  const { data: profiles = [] } = useQuery({
    queryKey: ["risk-discipline-profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds); return data ?? []; },
  });
  const rows = open.map(c => {
    const stu = students.find(s => s.id === c.student_id);
    const p = stu ? profiles.find(pr => pr.user_id === stu.user_id) : null;
    const name = p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : (stu?.student_id_number ?? "—");
    return { ...c, studentId: stu?.id ?? null, name };
  });
  return {
    openCount: open.length,
    expulsionRecommended: cases.filter(c => c.severity === "expulsion_recommended" && c.status !== "resolved").length,
    rows,
  };
}

interface FacultyRisk { id: string; name: string; students: number; unresolved: number; highCritical: number; share: number | null }
interface GroupRisk { id: string; name: string; course: number; students: number; unresolved: number }

function computeFacultyRisk(d: PerformanceData): FacultyRisk[] {
  if (!d.org) return [];
  return d.org.faculties.map(f => {
    const ids = d.org!.students.filter(s => s.faculty_id === f.id).map(s => s.id);
    const idSet = new Set(ids);
    const rows = d.riskAlerts.filter(r => idSet.has(r.student_id));
    return {
      id: f.id, name: f.name_tg, students: ids.length, unresolved: rows.length,
      highCritical: rows.filter(r => r.risk_level === "high" || r.risk_level === "critical").length,
      share: d.riskAlerts.length ? Math.round((rows.length / d.riskAlerts.length) * 100) : null,
    };
  }).sort((a, b) => b.unresolved - a.unresolved);
}

export function computeRiskHealth(d: PerformanceData): PillarHealth {
  const unresolved = d.riskAlerts.length;
  const highCritical = d.riskAlerts.filter(r => r.risk_level === "high" || r.risk_level === "critical").length;
  return {
    tone: highCritical > 0 ? "critical" : unresolved > 0 ? "warning" : "good",
    headline: `${unresolved}`,
    sub: highCritical > 0 ? `${highCritical} дар сатҳи баланд/критикӣ` : "Хатари ҳалнашуда кам",
  };
}

export function RiskPillar({ data }: { data: PerformanceData }) {
  const [drill, setDrill] = useState<Drill>({ level: "university" });
  const groupMembersQ = useGroupMembers(drill.groupId, drill.level === "group");
  const discipline = useDisciplineSummary();

  const facultyPerf = useMemo(() => computeFacultyRisk(data), [data]);
  const currentFaculty = drill.facultyId ? data.org?.faculties.find(f => f.id === drill.facultyId) : undefined;
  const currentFacultyPerf = drill.facultyId ? facultyPerf.find(f => f.id === drill.facultyId) : undefined;
  const currentGroup = drill.groupId ? data.org?.groups.find(g => g.id === drill.groupId) : undefined;

  const groupPerf: GroupRisk[] = useMemo(() => {
    if (drill.level === "university" || !drill.facultyId || !data.org) return [];
    const groupRows = data.org.groups.filter(g => g.faculty_id === drill.facultyId);
    return groupRows.map(g => {
      const ids = data.org!.students.filter(s => s.group_id === g.id).map(s => s.id);
      return { id: g.id, name: g.name, course: g.course, students: ids.length, unresolved: atRiskCountFor(ids, data.riskAlertsByStudent) };
    }).sort((a, b) => b.unresolved - a.unresolved);
  }, [drill, data]);

  const studentRows = useMemo(() => {
    if (drill.level !== "group" || !groupMembersQ.data) return [];
    return groupMembersQ.data.map(m => ({
      id: m.id, name: m.name, idNumber: m.idNumber,
      riskLevel: data.riskLevelByStudent.get(m.id) ?? null,
      unresolvedCount: data.riskAlertsByStudent.get(m.id) ?? 0,
    })).sort((a, b) => b.unresolvedCount - a.unresolvedCount);
  }, [drill.level, groupMembersQ.data, data]);

  const totalUnresolved = data.riskAlerts.length;
  const totalHighCritical = data.riskAlerts.filter(r => r.risk_level === "high" || r.risk_level === "critical").length;

  const trendChartData = useMemo(() => {
    const points = data.semesters.map((s, i) => {
      const opened = data.riskAlertsAll.filter(r => r.created_at >= s.start_date && r.created_at <= s.end_date).length;
      const resolved = data.riskAlertsAll.filter(r => r.resolved_at && r.resolved_at >= s.start_date && r.resolved_at <= s.end_date).length;
      return { x: i, label: s.type, opened, resolved };
    }).filter(p => p.opened > 0 || p.resolved > 0);
    return points.map(p => ({ label: p.label, value: p.opened > 0 ? Math.round((p.resolved / p.opened) * 100) : 0, forecast: null }));
  }, [data.semesters, data.riskAlertsAll]);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    if (drill.level === "university") {
      facultyPerf.forEach(f => {
        if (f.highCritical > 0) out.push({ severity: "critical", text: `«${f.name}» — ${f.highCritical} донишҷӯ дар хатари баланд/критикӣ`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
      });
    } else if (drill.level === "faculty") {
      groupPerf.forEach(g => {
        if (g.unresolved > 0) out.push({ severity: g.unresolved > 3 ? "critical" : "warning", text: `Гурӯҳи «${g.name}» — ${g.unresolved} хатари ҳалнашуда`, onClick: () => setDrill({ level: "group", facultyId: drill.facultyId, groupId: g.id }) });
      });
    } else if (drill.level === "group") {
      studentRows.forEach(s => {
        if (s.riskLevel === "high" || s.riskLevel === "critical") out.push({ severity: s.riskLevel === "critical" ? "critical" : "warning", text: `${s.name} — сатҳи хатари «${RISK_LABEL[s.riskLevel] ?? s.riskLevel}»` });
      });
    }
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [drill, facultyPerf, groupPerf, studentRows]);

  return (
    <div className="space-y-5">
      <Breadcrumb items={[
        { label: "Донишгоҳ", active: drill.level === "university", onClick: () => setDrill({ level: "university" }) },
        ...(currentFaculty ? [{ label: currentFaculty.name_tg, active: drill.level === "faculty", onClick: () => setDrill({ level: "faculty", facultyId: drill.facultyId }) }] : []),
        ...(drill.level === "group" && currentGroup ? [{ label: currentGroup.name, active: true }] : []),
      ]} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {drill.level === "university" && (
          <>
            <KpiCard icon={ShieldAlert} label="Хатари ҳалнашуда" value={totalUnresolved} tone={totalUnresolved > 0 ? "warning" : "good"} />
            <KpiCard icon={AlertTriangle} label="Баланд/Критикӣ" value={totalHighCritical} tone={totalHighCritical > 0 ? "critical" : "good"} />
            <KpiCard icon={CheckCircle2} label="Фоизи ҳалшуда (семестри охир)" value={trendChartData.length ? `${trendChartData[trendChartData.length - 1].value}%` : "—"} tone="neutral" />
            <KpiCard icon={Building2} label="Факултетҳои дар хатар" value={facultyPerf.filter(f => f.highCritical > 0).length} tone={facultyPerf.filter(f => f.highCritical > 0).length > 0 ? "warning" : "good"} />
            <KpiCard icon={ShieldAlert} label="Парвандаҳои интизомии кушода" value={discipline.openCount} tone={discipline.expulsionRecommended > 0 ? "critical" : discipline.openCount > 0 ? "warning" : "good"} />
          </>
        )}
        {drill.level === "faculty" && currentFacultyPerf && (
          <>
            <KpiCard icon={ShieldAlert} label="Хатари ҳалнашуда" value={currentFacultyPerf.unresolved} tone={currentFacultyPerf.unresolved > 0 ? "warning" : "good"} />
            <KpiCard icon={AlertTriangle} label="Баланд/Критикӣ" value={currentFacultyPerf.highCritical} tone={currentFacultyPerf.highCritical > 0 ? "critical" : "good"} />
            <KpiCard icon={Users} label="Саҳм аз ҷамъи донишгоҳ" value={currentFacultyPerf.share != null ? `${currentFacultyPerf.share}%` : "—"} tone="neutral" />
            <KpiCard icon={Building2} label="Донишҷӯён" value={currentFacultyPerf.students} tone="neutral" />
          </>
        )}
        {drill.level === "group" && (
          <>
            <KpiCard icon={ShieldAlert} label="Хатари ҳалнашуда" value={studentRows.reduce((a, s) => a + s.unresolvedCount, 0)} tone="warning" />
            <KpiCard icon={Users} label="Донишҷӯён" value={studentRows.length} tone="neutral" />
            <KpiCard icon={AlertTriangle} label="Баланд/Критикӣ" value={studentRows.filter(s => s.riskLevel === "high" || s.riskLevel === "critical").length} tone="critical" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {drill.level === "university" && (
            <>
              <TrendCard title="Фоизи ҳалшавии хатар аз рӯи семестр" data={trendChartData} hasForecast={false} valueLabel="Фоизи ҳалшуда" />
              <SectionPanel title="Консентратсияи хатар аз рӯи факултет" icon={Building2} count={facultyPerf.length}>
                {facultyPerf.length === 0 ? <EmptyState text="Хатари ҳалнашуда нест" /> : (
                  <div className="space-y-1.5">
                    {facultyPerf.map((f, i) => (
                      <RankRow key={f.id} rank={i + 1} onClick={() => setDrill({ level: "faculty", facultyId: f.id })}
                        title={f.name} subtitle={`${f.students} донишҷӯ`} score={f.unresolved}
                        pct={f.share} pctLabel="саҳм" meterTone={f.highCritical > 0 ? "critical" : "good"}
                        badge={f.highCritical > 0 ? { text: `${f.highCritical} критикӣ`, tone: "critical" } : undefined} />
                    ))}
                  </div>
                )}
              </SectionPanel>
              <SectionPanel title="Парвандаҳои интизомии кушода" icon={ShieldAlert} count={discipline.rows.length}>
                {discipline.rows.length === 0 ? <EmptyState text="Парвандаи кушода нест" /> : (
                  <div className="space-y-1.5">
                    {discipline.rows.slice(0, 8).map(r => (
                      <div key={r.id} onClick={() => window.open(`/rector/students/${r.studentId}`, "_self")} className="flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]">
                        <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: r.severity === "expulsion_recommended" ? "hsl(0 84% 48%)" : "hsl(38 92% 40%)" }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.name}</p>
                          <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{SEVERITY_LABEL[r.severity] ?? r.severity} · {daysSince(r.created_at)} рӯз</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionPanel>
            </>
          )}
          {drill.level === "faculty" && (
            <SectionPanel title="Хатар аз рӯи гурӯҳ" icon={Users} count={groupPerf.length}
              actions={currentFaculty && <a href={`/rector/faculties/${currentFaculty.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Профили факултет <ExternalLink className="h-3 w-3" /></a>}>
              {groupPerf.length === 0 ? <EmptyState text="Гурӯҳ ёфт нашуд" /> : (
                <div className="space-y-1.5">
                  {groupPerf.map((g, i) => (
                    <RankRow key={g.id} rank={i + 1} onClick={() => setDrill({ level: "group", facultyId: drill.facultyId, groupId: g.id })}
                      title={g.name} subtitle={`${g.course}-ум курс · ${g.students} донишҷӯ`} score={g.unresolved}
                      meterTone={g.unresolved > 0 ? "critical" : "good"} />
                  ))}
                </div>
              )}
            </SectionPanel>
          )}
          {drill.level === "group" && (
            <SectionPanel title="Донишҷӯён" icon={Users} count={studentRows.length}
              actions={currentGroup && <a href={`/rector/groups/${currentGroup.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Профили гурӯҳ <ExternalLink className="h-3 w-3" /></a>}>
              {!groupMembersQ.data ? <EmptyState text="Боркунӣ..." /> : studentRows.length === 0 ? <EmptyState text="Донишҷӯ ёфт нашуд" /> : (
                <div className="space-y-1.5">
                  {studentRows.map((s, i) => (
                    <RankRow key={s.id} rank={i + 1} onClick={() => window.open(`/rector/students/${s.id}`, "_self")}
                      avatar={initials(s.name.split(" ")[0], s.name.split(" ")[1])} title={s.name} subtitle={s.idNumber}
                      score={s.unresolvedCount} meterTone={s.riskLevel === "critical" || s.riskLevel === "high" ? "critical" : "good"}
                      badge={s.riskLevel ? { text: RISK_LABEL[s.riskLevel] ?? s.riskLevel, tone: s.riskLevel === "critical" || s.riskLevel === "high" ? "critical" : s.riskLevel === "medium" ? "warning" : "good" } : undefined} />
                  ))}
                </div>
              )}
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
