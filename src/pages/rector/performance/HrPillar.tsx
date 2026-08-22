import { useState, useMemo } from "react";
import { Users, GraduationCap, Award, AlertTriangle, Building2, BookOpen, ExternalLink } from "lucide-react";
import { KpiCard, EmptyState, SectionPanel, RankRow, Breadcrumb } from "./primitives";
import { PillarHealth, AlertItem, Drill } from "./types";
import { avgOf, weeksBetween } from "./helpers";
import { initials } from "@/lib/utils";
import type { PerformanceData } from "./usePerformanceData";
import type { LoadRow, ProfileLite } from "./usePerformanceData";

const ADVANCED_DEGREES = new Set(["phd", "professor"]);
const DEGREE_LABEL: Record<string, string> = { none: "Бе дараҷа", bachelor: "Бакалавр", specialist: "Мутахассис", master: "Магистр", phd: "Номзади илм / PhD", professor: "Профессор" };

interface FacultyHr {
  id: string; name: string; teacherCount: number; studentCount: number; ratio: number | null;
  advancedShare: number | null; deptsMissingHead: number; deptsTotal: number; avgLoadPct: number | null;
}
interface DeptHr { id: string; name: string; teacherCount: number; hasHead: boolean; advancedShare: number | null; avgLoadPct: number | null }
interface TeacherHr { id: string; name: string; degree: string; isFullTime: boolean; hours: number; contractedHours: number; loadPct: number | null; avgScore: number | null }

function computeFacultyHr(d: PerformanceData, headDeptSet: Set<string>, weeks: number): FacultyHr[] {
  if (!d.org) return [];
  const hoursByTeacher = new Map<string, number>();
  (d.loadData?.loads ?? []).forEach((l: LoadRow) => hoursByTeacher.set(l.teacher_id, (hoursByTeacher.get(l.teacher_id) ?? 0) + (l.lecture_hours || 0) + (l.seminar_hours || 0) + (l.lab_hours || 0)));

  return d.org.faculties.map(f => {
    const teachers = d.teacherProfiles.filter(t => t.faculty_id === f.id);
    const studentCount = d.org!.students.filter(s => s.faculty_id === f.id).length;
    const advanced = teachers.filter(t => ADVANCED_DEGREES.has(t.academic_degree)).length;
    const depts = d.org!.departments.filter(dd => dd.faculty_id === f.id);
    const deptsMissingHead = depts.filter(dd => !headDeptSet.has(dd.id)).length;
    const loadPcts = teachers.filter(t => t.weekly_hours_limit > 0).map(t => {
      const actual = hoursByTeacher.get(t.user_id) ?? 0;
      const contracted = t.weekly_hours_limit * weeks;
      return contracted > 0 ? (actual / contracted) * 100 : null;
    }).filter((v): v is number => v != null);
    return {
      id: f.id, name: f.name_tg, teacherCount: teachers.length, studentCount,
      ratio: teachers.length ? +(studentCount / teachers.length).toFixed(1) : null,
      advancedShare: teachers.length ? Math.round((advanced / teachers.length) * 100) : null,
      deptsMissingHead, deptsTotal: depts.length,
      avgLoadPct: loadPcts.length ? Math.round(avgOf(loadPcts) ?? 0) : null,
    };
  }).sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1));
}

export function computeHrHealth(d: PerformanceData): PillarHealth {
  const headSet = new Set(d.headOfDeptRows.map(r => r.department_id as string));
  const weeks = d.refSemester ? weeksBetween(d.refSemester.start_date, d.refSemester.end_date) : 18;
  const faculties = computeFacultyHr(d, headSet, weeks);
  const missing = faculties.reduce((a, f) => a + f.deptsMissingHead, 0);
  const teacherCount = d.teacherProfiles.length;
  if (teacherCount === 0) return { tone: "neutral", headline: "—", sub: "Маълумот нест" };
  return {
    tone: missing > 0 ? "warning" : "good",
    headline: `${teacherCount}`,
    sub: missing > 0 ? `${missing} кафедра бе мудир` : "Роҳбарии кафедраҳо пурра",
  };
}

export function HrPillar({ data }: { data: PerformanceData }) {
  const [drill, setDrill] = useState<Drill>({ level: "university" });

  const weeks = data.refSemester ? weeksBetween(data.refSemester.start_date, data.refSemester.end_date) : 18;
  const headDeptSet = useMemo(() => new Set(data.headOfDeptRows.map(r => r.department_id as string)), [data.headOfDeptRows]);
  const facultyPerf = useMemo(() => computeFacultyHr(data, headDeptSet, weeks), [data, headDeptSet, weeks]);
  const currentFaculty = drill.facultyId ? data.org?.faculties.find(f => f.id === drill.facultyId) : undefined;
  const currentFacultyPerf = drill.facultyId ? facultyPerf.find(f => f.id === drill.facultyId) : undefined;
  const currentDept = drill.departmentId ? data.org?.departments.find(dd => dd.id === drill.departmentId) : undefined;

  const hoursByTeacher = useMemo(() => {
    const m = new Map<string, number>();
    (data.loadData?.loads ?? []).forEach((l: LoadRow) => m.set(l.teacher_id, (m.get(l.teacher_id) ?? 0) + (l.lecture_hours || 0) + (l.seminar_hours || 0) + (l.lab_hours || 0)));
    return m;
  }, [data.loadData]);

  const deptPerf: DeptHr[] = useMemo(() => {
    if (drill.level === "university" || !drill.facultyId || !data.org) return [];
    const depts = data.org.departments.filter(dd => dd.faculty_id === drill.facultyId);
    return depts.map(dd => {
      const teachers = data.teacherProfiles.filter(t => t.department_id === dd.id);
      const advanced = teachers.filter(t => ADVANCED_DEGREES.has(t.academic_degree)).length;
      const loadPcts = teachers.filter(t => t.weekly_hours_limit > 0).map(t => {
        const actual = hoursByTeacher.get(t.user_id) ?? 0;
        const contracted = t.weekly_hours_limit * weeks;
        return contracted > 0 ? (actual / contracted) * 100 : null;
      }).filter((v): v is number => v != null);
      return {
        id: dd.id, name: dd.name_tg, teacherCount: teachers.length, hasHead: headDeptSet.has(dd.id),
        advancedShare: teachers.length ? Math.round((advanced / teachers.length) * 100) : null,
        avgLoadPct: loadPcts.length ? Math.round(avgOf(loadPcts) ?? 0) : null,
      };
    }).sort((a, b) => b.teacherCount - a.teacherCount);
  }, [drill, data, headDeptSet, hoursByTeacher, weeks]);

  const teacherPerf: TeacherHr[] = useMemo(() => {
    if (drill.level !== "department" || !drill.departmentId) return [];
    const teachers = data.teacherProfiles.filter(t => t.department_id === drill.departmentId);
    const profMap = new Map((data.loadData?.profiles ?? []).map((p: ProfileLite) => [p.user_id, p]));
    return teachers.map(t => {
      const p = profMap.get(t.user_id);
      const name = p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || p.email || "Устод") : "Устод";
      const hours = hoursByTeacher.get(t.user_id) ?? 0;
      const contracted = t.weekly_hours_limit * weeks;
      const scores = (data.loadData?.loads ?? []).filter((l: LoadRow) => l.teacher_id === t.user_id)
        .flatMap((l: LoadRow) => (data.resultsBySubjectRef.get(l.subject_id) ?? []).filter(r => data.studentGroupMap.get(r.student_id) === l.group_id).map(r => Number(r.final_score)));
      return {
        id: t.user_id, name, degree: t.academic_degree, isFullTime: t.is_full_time,
        hours, contractedHours: Math.round(contracted), loadPct: contracted > 0 ? Math.round((hours / contracted) * 100) : null,
        avgScore: avgOf(scores),
      };
    }).sort((a, b) => (b.loadPct ?? 0) - (a.loadPct ?? 0));
  }, [drill, data, hoursByTeacher, weeks]);

  const uniTeacherCount = data.teacherProfiles.length;
  const uniStudentCount = data.org?.students.length ?? 0;
  const uniRatio = uniTeacherCount ? +(uniStudentCount / uniTeacherCount).toFixed(1) : null;
  const uniAdvancedShare = uniTeacherCount ? Math.round((data.teacherProfiles.filter(t => ADVANCED_DEGREES.has(t.academic_degree)).length / uniTeacherCount) * 100) : null;
  const totalMissingHead = facultyPerf.reduce((a, f) => a + f.deptsMissingHead, 0);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    if (drill.level === "university") {
      facultyPerf.forEach(f => {
        if (f.deptsMissingHead > 0) out.push({ severity: "warning", text: `«${f.name}» — ${f.deptsMissingHead} аз ${f.deptsTotal} кафедра бе мудир`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
        if (f.avgLoadPct != null && f.avgLoadPct > 130) out.push({ severity: "critical", text: `«${f.name}» — сарбории миёна ${f.avgLoadPct}% аз ҳадди шартномавӣ`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
      });
    } else if (drill.level === "faculty") {
      deptPerf.forEach(dd => {
        if (!dd.hasHead) out.push({ severity: "warning", text: `Кафедраи «${dd.name}» мудир надорад`, onClick: () => setDrill({ level: "department", facultyId: drill.facultyId, departmentId: dd.id }) });
      });
    } else if (drill.level === "department") {
      teacherPerf.forEach(t => {
        if (t.loadPct != null && t.loadPct > 130) out.push({ severity: "critical", text: `Устод «${t.name}» — сарборӣ ${t.loadPct}% аз ҳадд` });
        if (t.loadPct != null && t.loadPct < 40) out.push({ severity: "warning", text: `Устод «${t.name}» — сарборӣ танҳо ${t.loadPct}%` });
      });
    }
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [drill, facultyPerf, deptPerf, teacherPerf]);

  return (
    <div className="space-y-5">
      <Breadcrumb items={[
        { label: "Донишгоҳ", active: drill.level === "university", onClick: () => setDrill({ level: "university" }) },
        ...(currentFaculty ? [{ label: currentFaculty.name_tg, active: drill.level === "faculty", onClick: () => setDrill({ level: "faculty", facultyId: drill.facultyId }) }] : []),
        ...(drill.level === "department" && currentDept ? [{ label: currentDept.name_tg, active: true }] : []),
      ]} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {drill.level === "university" && (
          <>
            <KpiCard icon={Users} label="Омӯзгорон" value={uniTeacherCount} tone="neutral" />
            <KpiCard icon={Users} label="Нисбати дон./ом." value={uniRatio != null ? `1:${uniRatio}` : "—"} tone="neutral" />
            <KpiCard icon={GraduationCap} label="Дараҷаи баланд" value={uniAdvancedShare != null ? `${uniAdvancedShare}%` : "—"} tone="neutral" hint="PhD / профессор" />
            <KpiCard icon={AlertTriangle} label="Кафедра бе мудир" value={totalMissingHead} tone={totalMissingHead > 0 ? "warning" : "good"} />
          </>
        )}
        {drill.level === "faculty" && currentFacultyPerf && (
          <>
            <KpiCard icon={Users} label="Омӯзгорон" value={currentFacultyPerf.teacherCount} tone="neutral" />
            <KpiCard icon={Users} label="Нисбати дон./ом." value={currentFacultyPerf.ratio != null ? `1:${currentFacultyPerf.ratio}` : "—"} tone="neutral" />
            <KpiCard icon={GraduationCap} label="Дараҷаи баланд" value={currentFacultyPerf.advancedShare != null ? `${currentFacultyPerf.advancedShare}%` : "—"} tone="neutral" />
            <KpiCard icon={AlertTriangle} label="Кафедра бе мудир" value={currentFacultyPerf.deptsMissingHead} tone={currentFacultyPerf.deptsMissingHead > 0 ? "warning" : "good"} />
          </>
        )}
        {drill.level === "department" && (
          <>
            <KpiCard icon={Users} label="Омӯзгорон" value={teacherPerf.length} tone="neutral" />
            <KpiCard icon={Award} label="Мудир" value={headDeptSet.has(drill.departmentId ?? "") ? "Таъин шуда" : "Холӣ"} tone={headDeptSet.has(drill.departmentId ?? "") ? "good" : "warning"} />
            <KpiCard icon={GraduationCap} label="Дараҷаи баланд" value={teacherPerf.length ? `${Math.round((teacherPerf.filter(t => ADVANCED_DEGREES.has(t.degree)).length / teacherPerf.length) * 100)}%` : "—"} tone="neutral" />
            <KpiCard icon={AlertTriangle} label="Сербор (>130%)" value={teacherPerf.filter(t => (t.loadPct ?? 0) > 130).length} tone={teacherPerf.filter(t => (t.loadPct ?? 0) > 130).length > 0 ? "warning" : "good"} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {drill.level === "university" && (
            <SectionPanel title="Кадрҳо аз рӯи факултет" icon={Building2} count={facultyPerf.length}>
              {facultyPerf.length === 0 ? <EmptyState text="Маълумот нест" /> : (
                <div className="space-y-1.5">
                  {facultyPerf.map((f, i) => (
                    <RankRow key={f.id} rank={i + 1} onClick={() => setDrill({ level: "faculty", facultyId: f.id })}
                      title={f.name} subtitle={`${f.teacherCount} устод · 1:${f.ratio ?? "—"}`}
                      score={f.avgLoadPct} scoreSuffix="%" pct={f.advancedShare} pctLabel="дараҷаи баланд"
                      meterTone={f.avgLoadPct != null && f.avgLoadPct > 130 ? "critical" : "good"}
                      badge={f.deptsMissingHead > 0 ? { text: `${f.deptsMissingHead} бе мудир`, tone: "warning" } : undefined} />
                  ))}
                </div>
              )}
            </SectionPanel>
          )}
          {drill.level === "faculty" && (
            <SectionPanel title="Кафедраҳо" icon={Building2} count={deptPerf.length}
              actions={currentFaculty && <a href={`/rector/faculties/${currentFaculty.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Профили факултет <ExternalLink className="h-3 w-3" /></a>}>
              {deptPerf.length === 0 ? <EmptyState text="Кафедра ёфт нашуд" /> : (
                <div className="space-y-1.5">
                  {deptPerf.map((dd, i) => (
                    <RankRow key={dd.id} rank={i + 1} onClick={() => setDrill({ level: "department", facultyId: drill.facultyId, departmentId: dd.id })}
                      title={dd.name} subtitle={`${dd.teacherCount} устод`} score={dd.avgLoadPct} scoreSuffix="%"
                      pct={dd.advancedShare} pctLabel="дараҷаи баланд" meterTone={dd.avgLoadPct != null && dd.avgLoadPct > 130 ? "critical" : "good"}
                      badge={!dd.hasHead ? { text: "бе мудир", tone: "warning" } : undefined} />
                  ))}
                </div>
              )}
            </SectionPanel>
          )}
          {drill.level === "department" && (
            <SectionPanel title="Устодони кафедра" icon={BookOpen} count={teacherPerf.length}
              actions={currentDept && <a href={`/rector/departments/${currentDept.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Профили кафедра <ExternalLink className="h-3 w-3" /></a>}>
              {teacherPerf.length === 0 ? <EmptyState text="Устод ёфт нашуд" /> : (
                <div className="space-y-1.5">
                  {teacherPerf.map((t, i) => (
                    <RankRow key={t.id} rank={i + 1} onClick={() => window.open(`/rector/staff/${t.id}`, "_self")}
                      avatar={initials(t.name.split(" ")[0], t.name.split(" ")[1])} title={t.name}
                      subtitle={`${DEGREE_LABEL[t.degree] ?? t.degree}${t.isFullTime ? "" : " · ним ставка"} · ${t.hours}/${t.contractedHours}с`}
                      score={t.loadPct} scoreSuffix="%" pct={t.avgScore} pctLabel="балли донишҷӯён"
                      meterTone={t.loadPct != null && t.loadPct > 130 ? "critical" : t.loadPct != null && t.loadPct < 40 ? "warning" : "good"} />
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
