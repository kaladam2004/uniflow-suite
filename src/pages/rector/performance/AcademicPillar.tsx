import { useState, useMemo } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, ClipboardCheck, UserCheck, Layers, BookOpen, ExternalLink, Search, Building2 } from "lucide-react";
import { KpiCard, DeltaChip, EmptyState, SectionPanel, RankRow, TrendCard, Breadcrumb } from "./primitives";
import { LOW_SCORE, LOW_PASS, LOW_ATTEND, PillarHealth, AlertItem, Drill } from "./types";
import { avgOf, attendanceRateFor, atRiskCountFor } from "./helpers";
import { initials } from "@/lib/utils";
import type { PerformanceData } from "./usePerformanceData";
import type { LoadRow, SubjectLite, ProfileLite } from "./usePerformanceData";

interface FacultyAcademic {
  id: string; name: string; students: number; avgScore: number | null; passRate: number | null;
  attendance: number | null; retakeRatio: number | null; draftCurricula: number; prevAvgScore: number | null;
}
interface DeptAcademic { id: string; name: string; teacherCount: number; subjectCount: number; studentsCovered: number; avgScore: number | null; passRate: number | null }
interface TeacherAcademic { id: string; name: string; subjects: string[]; hours: number; studentsCount: number; avgScore: number | null; passRate: number | null }
interface SubjectAcademic { id: string; name: string; avgScore: number | null; passRate: number | null; students: number }

function computeFacultyAcademic(d: PerformanceData): FacultyAcademic[] {
  if (!d.org) return [];
  const groupFacultyMap = new Map(d.org.groups.map(g => [g.id, g.faculty_id]));
  const examsByFaculty = new Map<string, { retake: number; total: number }>();
  d.exams.filter(e => e.semester_id === d.referenceSemesterId).forEach(e => {
    const facId = groupFacultyMap.get(e.group_id);
    if (!facId) return;
    const b = examsByFaculty.get(facId) ?? { retake: 0, total: 0 };
    b.total++; if (e.session !== "regular") b.retake++;
    examsByFaculty.set(facId, b);
  });
  return d.org.faculties.map(f => {
    const ids = d.org!.students.filter(s => s.faculty_id === f.id).map(s => s.id);
    const scores = ids.flatMap(id => d.scoreByStudentRef.get(id) ?? []);
    let passed = 0, total = 0;
    ids.forEach(id => { const c = d.passByStudentRef.get(id); if (c) { passed += c.p; total += c.t; } });
    const prevScores = ids.flatMap(id => d.scoreByStudentPrev.get(id) ?? []);
    const ex = examsByFaculty.get(f.id);
    const draftCurricula = d.curriculumPlans.filter(c => c.faculty_id === f.id && c.status === "draft").length;
    return {
      id: f.id, name: f.name_tg, students: ids.length,
      avgScore: avgOf(scores), passRate: total ? Math.round((passed / total) * 100) : null,
      attendance: attendanceRateFor(ids, d.attendanceByStudent),
      retakeRatio: ex && ex.total > 0 ? Math.round((ex.retake / ex.total) * 100) : null,
      draftCurricula, prevAvgScore: avgOf(prevScores),
    };
  }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
}

export function computeAcademicHealth(d: PerformanceData): PillarHealth {
  const faculties = computeFacultyAcademic(d);
  const scores = faculties.filter(f => f.avgScore != null).map(f => f.avgScore as number);
  const avg = avgOf(scores);
  const low = faculties.filter(f => f.avgScore != null && f.avgScore < LOW_SCORE).length;
  if (avg == null) return { tone: "neutral", headline: "—", sub: "Маълумот нест" };
  return {
    tone: low > 0 ? (low > faculties.length / 2 ? "critical" : "warning") : "good",
    headline: `${avg}`,
    sub: low > 0 ? `${low} факултет поин аз ${LOW_SCORE}` : "Дар доираи мӯътадил",
  };
}

export function AcademicPillar({ data }: { data: PerformanceData }) {
  const [drill, setDrill] = useState<Drill>({ level: "university" });
  const [tab, setTab] = useState<"departments" | "groups">("departments");
  const [teacherSearch, setTeacherSearch] = useState("");

  const facultyPerf = useMemo(() => computeFacultyAcademic(data), [data]);
  const currentFaculty = drill.facultyId ? data.org?.faculties.find(f => f.id === drill.facultyId) : undefined;
  const currentFacultyPerf = drill.facultyId ? facultyPerf.find(f => f.id === drill.facultyId) : undefined;
  const currentDept = drill.departmentId ? data.org?.departments.find(dd => dd.id === drill.departmentId) : undefined;

  const deptPerf: DeptAcademic[] = useMemo(() => {
    if (drill.level === "university" || !drill.facultyId || !data.org || !data.loadData) return [];
    const deptRows = data.org.departments.filter(dd => dd.faculty_id === drill.facultyId);
    const { subjects, loads } = data.loadData;
    return deptRows.map(dd => {
      const subjIds = subjects.filter(s => s.department_id === dd.id).map(s => s.id);
      const rows = subjIds.flatMap(sid => data.resultsBySubjectRef.get(sid) ?? []);
      const teacherIds = new Set(loads.filter(l => subjIds.includes(l.subject_id)).map(l => l.teacher_id));
      const studentIds = new Set(rows.map(r => r.student_id));
      const passed = rows.filter(r => r.is_passed).length;
      return {
        id: dd.id, name: dd.name_tg, teacherCount: teacherIds.size, subjectCount: subjIds.length, studentsCovered: studentIds.size,
        avgScore: avgOf(rows.map(r => Number(r.final_score))), passRate: rows.length ? Math.round((passed / rows.length) * 100) : null,
      };
    }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
  }, [drill, data]);

  const groupPerf = useMemo(() => {
    if (drill.level === "university" || !drill.facultyId || !data.org) return [];
    const groupRows = data.org.groups.filter(g => g.faculty_id === drill.facultyId);
    return groupRows.map(g => {
      const ids = data.org!.students.filter(s => s.group_id === g.id).map(s => s.id);
      const scores = ids.flatMap(id => data.scoreByStudentRef.get(id) ?? []);
      let passed = 0, total = 0;
      ids.forEach(id => { const c = data.passByStudentRef.get(id); if (c) { passed += c.p; total += c.t; } });
      return {
        id: g.id, name: g.name, course: g.course, students: ids.length,
        avgScore: avgOf(scores), passRate: total ? Math.round((passed / total) * 100) : null,
        atRisk: atRiskCountFor(ids, data.riskAlertsByStudent),
      };
    }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
  }, [drill, data]);

  const deptSubjectIds = useMemo(() => {
    if (!drill.departmentId || !data.loadData) return [];
    return data.loadData.subjects.filter(s => s.department_id === drill.departmentId).map(s => s.id);
  }, [drill.departmentId, data.loadData]);

  const teacherPerf: TeacherAcademic[] = useMemo(() => {
    if (drill.level !== "department" || !data.loadData || !deptSubjectIds.length) return [];
    const { loads, subjects, profiles } = data.loadData;
    const bySubjId = new Map(subjects.map((s: SubjectLite) => [s.id, s]));
    type Bucket = { subjects: Set<string>; hours: number; scores: number[]; passed: number; total: number; students: Set<string> };
    const byTeacher = new Map<string, Bucket>();
    loads.filter((l: LoadRow) => deptSubjectIds.includes(l.subject_id)).forEach((l: LoadRow) => {
      const bucket = byTeacher.get(l.teacher_id) ?? { subjects: new Set(), hours: 0, scores: [], passed: 0, total: 0, students: new Set() };
      bucket.subjects.add(l.subject_id);
      bucket.hours += (l.lecture_hours || 0) + (l.seminar_hours || 0) + (l.lab_hours || 0);
      const rows = (data.resultsBySubjectRef.get(l.subject_id) ?? []).filter(r => data.studentGroupMap.get(r.student_id) === l.group_id);
      rows.forEach(r => { bucket.scores.push(Number(r.final_score)); bucket.total++; if (r.is_passed) bucket.passed++; bucket.students.add(r.student_id); });
      byTeacher.set(l.teacher_id, bucket);
    });
    const profMap = new Map(profiles.map((p: ProfileLite) => [p.user_id, p]));
    return [...byTeacher.entries()].map(([tid, b]) => {
      const p = profMap.get(tid);
      const name = p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || p.email || "Устод") : "Устод";
      return {
        id: tid, name, subjects: [...b.subjects].map(sid => bySubjId.get(sid)?.name_tg ?? "—"),
        hours: b.hours, studentsCount: b.students.size,
        avgScore: avgOf(b.scores), passRate: b.total ? Math.round((b.passed / b.total) * 100) : null,
      };
    }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
  }, [drill.level, data, deptSubjectIds]);

  const subjectPerf: SubjectAcademic[] = useMemo(() => {
    if (drill.level !== "department" || !data.loadData) return [];
    return deptSubjectIds.map(sid => {
      const subj = data.loadData!.subjects.find((s: SubjectLite) => s.id === sid);
      const rows = data.resultsBySubjectRef.get(sid) ?? [];
      return {
        id: sid, name: subj?.name_tg ?? "—",
        avgScore: avgOf(rows.map(r => Number(r.final_score))),
        passRate: rows.length ? Math.round((rows.filter(r => r.is_passed).length / rows.length) * 100) : null,
        students: new Set(rows.map(r => r.student_id)).size,
      };
    }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
  }, [drill.level, deptSubjectIds, data]);

  const deptPerfCurrent = deptPerf.find(dd => dd.id === drill.departmentId);

  const uniAvgScore = avgOf(data.resultsRef.map(r => Number(r.final_score)));
  const uniPassRate = data.resultsRef.length ? Math.round((data.resultsRef.filter(r => r.is_passed).length / data.resultsRef.length) * 100) : null;
  const uniAttendance = attendanceRateFor([...data.studentMap.keys()], data.attendanceByStudent);

  const trendChartData = useMemo(() => {
    const base = data.trendPoints.map(p => ({ label: p.label, value: p.avgScore as number | null, forecast: null as number | null }));
    if (data.forecastValue != null && base.length) {
      base[base.length - 1] = { ...base[base.length - 1], forecast: base[base.length - 1].value };
      base.push({ label: "Прогноз", value: null, forecast: data.forecastValue });
    }
    return base;
  }, [data.trendPoints, data.forecastValue]);

  const alerts: AlertItem[] = useMemo(() => {
    const out: AlertItem[] = [];
    if (drill.level === "university") {
      facultyPerf.forEach(f => {
        if (f.avgScore != null && f.avgScore < LOW_SCORE) out.push({ severity: "critical", text: `«${f.name}» — балли миёна ${f.avgScore}`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
        if (f.retakeRatio != null && f.retakeRatio > 25) out.push({ severity: "warning", text: `«${f.name}» — ${f.retakeRatio}% имтиҳонҳо такрорӣ (сифати таълим/санҷиш зери шубҳа)`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
        if (f.draftCurricula > 0) out.push({ severity: "warning", text: `«${f.name}» — ${f.draftCurricula} нақшаи таълимӣ ҳанӯз тасдиқ нашудааст`, onClick: () => setDrill({ level: "faculty", facultyId: f.id }) });
      });
    } else if (drill.level === "faculty" && currentFacultyPerf) {
      deptPerf.forEach(dd => {
        if (dd.avgScore != null && currentFacultyPerf.avgScore != null && dd.avgScore < currentFacultyPerf.avgScore - 8) {
          out.push({ severity: "warning", text: `Кафедраи «${dd.name}» аз миёнаи факултет ${(currentFacultyPerf.avgScore - dd.avgScore).toFixed(1)} балл поинтар`, onClick: () => setDrill({ level: "department", facultyId: drill.facultyId, departmentId: dd.id }) });
        }
      });
    } else if (drill.level === "department") {
      teacherPerf.forEach(t => {
        if (t.avgScore != null && deptPerfCurrent?.avgScore != null && t.avgScore < deptPerfCurrent.avgScore - 10) {
          out.push({ severity: "warning", text: `Устод «${t.name}» аз миёнаи кафедра ${(deptPerfCurrent.avgScore - t.avgScore).toFixed(1)} балл поинтар` });
        }
      });
    }
    const order = { critical: 0, warning: 1, neutral: 2, good: 3 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 6);
  }, [drill, facultyPerf, deptPerf, teacherPerf, currentFacultyPerf, deptPerfCurrent]);

  const rootCause = useMemo(() => {
    if (drill.level === "faculty" && currentFacultyPerf) {
      const parts: string[] = [];
      if (uniAvgScore != null && currentFacultyPerf.avgScore != null) {
        const diff = +(currentFacultyPerf.avgScore - uniAvgScore).toFixed(1);
        if (Math.abs(diff) >= 1) parts.push(`балли миёна нисбат ба донишгоҳ ${diff > 0 ? "+" : ""}${diff}`);
      }
      if (uniAttendance != null && currentFacultyPerf.attendance != null) {
        const diff = currentFacultyPerf.attendance - uniAttendance;
        if (Math.abs(diff) >= 3) parts.push(`давомот ${diff > 0 ? "+" : ""}${diff}% нисбат ба донишгоҳ`);
      }
      if (currentFacultyPerf.retakeRatio != null && currentFacultyPerf.retakeRatio > 20) parts.push(`${currentFacultyPerf.retakeRatio}% имтиҳонҳо такрорӣ`);
      return parts.length ? parts.join(" · ") : "Нишондиҳандаҳо дар доираи миёнаи донишгоҳ қарор доранд.";
    }
    if (drill.level === "department" && deptPerfCurrent && currentFacultyPerf) {
      const parts: string[] = [];
      if (currentFacultyPerf.avgScore != null && deptPerfCurrent.avgScore != null) {
        const diff = +(deptPerfCurrent.avgScore - currentFacultyPerf.avgScore).toFixed(1);
        if (Math.abs(diff) >= 1) parts.push(`балли миёна нисбат ба факултет ${diff > 0 ? "+" : ""}${diff}`);
      }
      const worst = [...subjectPerf].filter(s => s.avgScore != null).sort((a, b) => (a.avgScore ?? 0) - (b.avgScore ?? 0))[0];
      if (worst && worst.avgScore != null && worst.avgScore < LOW_SCORE) parts.push(`фанни сустарин: «${worst.name}» (${worst.avgScore})`);
      return parts.length ? parts.join(" · ") : "Кафедра дар доираи миёнаи факултет қарор дорад.";
    }
    return null;
  }, [drill.level, currentFacultyPerf, uniAvgScore, uniAttendance, deptPerfCurrent, subjectPerf]);

  const filteredTeachers = teacherPerf.filter(t => t.name.toLowerCase().includes(teacherSearch.toLowerCase()));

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
            <KpiCard icon={TrendingUp} label="Балли миёна" value={uniAvgScore ?? "—"} tone="neutral" hint={data.refSemester ? `семестри ${data.refSemester.type}` : ""} />
            <KpiCard icon={ClipboardCheck} label="Муваффақият" value={uniPassRate != null ? `${uniPassRate}%` : "—"} tone={uniPassRate != null && uniPassRate < LOW_PASS ? "critical" : "good"} />
            <KpiCard icon={UserCheck} label="Давомот" value={uniAttendance != null ? `${uniAttendance}%` : "—"} tone={uniAttendance != null && uniAttendance < LOW_ATTEND ? "warning" : "good"} />
            <KpiCard icon={Layers} label="Нақшаҳои дар лоиҳа" value={data.curriculumPlans.filter(c => c.status === "draft").length} tone={data.curriculumPlans.filter(c => c.status === "draft").length > 0 ? "warning" : "good"} hint="тасдиқ талаб мекунад" />
          </>
        )}
        {drill.level === "faculty" && currentFacultyPerf && (
          <>
            <KpiCard icon={TrendingUp} label="Балли миёна" value={currentFacultyPerf.avgScore ?? "—"} tone="neutral" delta={<DeltaChip curr={currentFacultyPerf.avgScore} prev={currentFacultyPerf.prevAvgScore} />} />
            <KpiCard icon={ClipboardCheck} label="Муваффақият" value={currentFacultyPerf.passRate != null ? `${currentFacultyPerf.passRate}%` : "—"} tone={currentFacultyPerf.passRate != null && currentFacultyPerf.passRate < LOW_PASS ? "critical" : "good"} />
            <KpiCard icon={UserCheck} label="Давомот" value={currentFacultyPerf.attendance != null ? `${currentFacultyPerf.attendance}%` : "—"} tone={currentFacultyPerf.attendance != null && currentFacultyPerf.attendance < LOW_ATTEND ? "warning" : "good"} />
            <KpiCard icon={Layers} label="Имтиҳони такрорӣ" value={currentFacultyPerf.retakeRatio != null ? `${currentFacultyPerf.retakeRatio}%` : "—"} tone={currentFacultyPerf.retakeRatio != null && currentFacultyPerf.retakeRatio > 25 ? "warning" : "good"} />
          </>
        )}
        {drill.level === "department" && deptPerfCurrent && (
          <>
            <KpiCard icon={TrendingUp} label="Балли миёна" value={deptPerfCurrent.avgScore ?? "—"} tone="neutral" />
            <KpiCard icon={ClipboardCheck} label="Муваффақият" value={deptPerfCurrent.passRate != null ? `${deptPerfCurrent.passRate}%` : "—"} tone={deptPerfCurrent.passRate != null && deptPerfCurrent.passRate < LOW_PASS ? "critical" : "good"} />
            <KpiCard icon={BookOpen} label="Устодон" value={deptPerfCurrent.teacherCount} tone="neutral" />
            <KpiCard icon={Layers} label="Фанҳо" value={deptPerfCurrent.subjectCount} tone="neutral" hint={`${deptPerfCurrent.studentsCovered} донишҷӯ`} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {drill.level === "university" && (
            <>
              <TrendCard title="Тамоюли балли миёнаи умумидонишгоҳӣ" data={trendChartData} hasForecast={data.forecastValue != null} />
              <SectionPanel title="Муқоисаи факултетҳо" icon={Building2} count={facultyPerf.length}>
                {facultyPerf.length === 0 ? <EmptyState text="Маълумот нест" /> : (
                  <div className="space-y-1.5">
                    {facultyPerf.map((f, i) => (
                      <RankRow key={f.id} rank={i + 1} onClick={() => setDrill({ level: "faculty", facultyId: f.id })}
                        title={f.name} subtitle={`${f.students} донишҷӯ`} score={f.avgScore} pct={f.passRate}
                        meterTone={f.avgScore != null && f.avgScore < LOW_SCORE ? "critical" : "good"}
                        extra={<DeltaChip curr={f.avgScore} prev={f.prevAvgScore} />} />
                    ))}
                  </div>
                )}
              </SectionPanel>
            </>
          )}
          {drill.level === "faculty" && currentFaculty && (
            <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <a href={`/rector/faculties/${currentFaculty.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>
                  Профили пурраи факултет <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <Tabs value={tab} onValueChange={v => setTab(v as "departments" | "groups")}>
                <TabsList className="h-auto p-1.5 gap-1 mx-4 mt-4 rounded-xl" style={{ background: "hsl(var(--muted)/0.6)" }}>
                  <TabsTrigger value="departments" className="text-[12.5px] font-semibold rounded-lg px-4 py-2">Кафедраҳо ({deptPerf.length})</TabsTrigger>
                  <TabsTrigger value="groups" className="text-[12.5px] font-semibold rounded-lg px-4 py-2">Гурӯҳҳо ({groupPerf.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="departments" className="p-4 space-y-1.5">
                  {!data.loadData ? <Skeleton className="h-32 rounded-xl" /> : deptPerf.length === 0 ? <EmptyState text="Кафедра ёфт нашуд" /> : deptPerf.map((dd, i) => (
                    <RankRow key={dd.id} rank={i + 1} onClick={() => setDrill({ level: "department", facultyId: drill.facultyId, departmentId: dd.id })}
                      title={dd.name} subtitle={`${dd.teacherCount} устод · ${dd.subjectCount} фан`} score={dd.avgScore} pct={dd.passRate}
                      meterTone={dd.avgScore != null && dd.avgScore < LOW_SCORE ? "critical" : "good"} />
                  ))}
                </TabsContent>
                <TabsContent value="groups" className="p-4 space-y-1.5">
                  {groupPerf.length === 0 ? <EmptyState text="Гурӯҳ ёфт нашуд" /> : groupPerf.map((g, i) => (
                    <RankRow key={g.id} rank={i + 1} title={g.name} subtitle={`${g.course}-ум курс · ${g.students} донишҷӯ`}
                      score={g.avgScore} pct={g.passRate} meterTone={g.avgScore != null && g.avgScore < LOW_SCORE ? "critical" : "good"}
                      badge={g.atRisk > 0 ? { text: `${g.atRisk} хатар`, tone: "critical" } : undefined} />
                  ))}
                </TabsContent>
              </Tabs>
            </div>
          )}
          {drill.level === "department" && currentDept && (
            <>
              <SectionPanel title="Рейтинги устодон" icon={BookOpen} count={filteredTeachers.length}
                actions={<a href={`/rector/departments/${currentDept.id}`} className="text-[11.5px] font-semibold flex items-center gap-1 hover:opacity-70" style={{ color: "hsl(243 75% 59%)" }}>Профили кафедра <ExternalLink className="h-3 w-3" /></a>}>
                <div className="flex items-center gap-2 p-1.5 mb-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <Search className="h-3.5 w-3.5 ml-2" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input value={teacherSearch} onChange={e => setTeacherSearch(e.target.value)} placeholder="Ҷустуҷӯи устод..."
                    className="flex-1 h-8 bg-transparent border-0 outline-none text-[12.5px]" style={{ color: "hsl(var(--foreground))" }} />
                </div>
                {filteredTeachers.length === 0 ? <EmptyState text="Дар ин семестр устоди сабтшуда нест" /> : (
                  <div className="space-y-1.5">
                    {filteredTeachers.map((t, i) => (
                      <RankRow key={t.id} rank={i + 1} onClick={() => window.open(`/rector/staff/${t.id}`, "_self")}
                        avatar={initials(t.name.split(" ")[0], t.name.split(" ")[1])} title={t.name}
                        subtitle={`${t.subjects.slice(0, 3).join(", ")}${t.subjects.length > 3 ? "…" : ""} · ${t.hours}с`}
                        score={t.avgScore} pct={t.passRate} meterTone={t.avgScore != null && t.avgScore < LOW_SCORE ? "critical" : "good"} />
                    ))}
                  </div>
                )}
              </SectionPanel>
              <SectionPanel title="Натиҷа аз рӯи фан" icon={Layers} count={subjectPerf.length}>
                {subjectPerf.length === 0 ? <EmptyState text="Фан бо натиҷа нест" /> : (
                  <div className="space-y-1.5">
                    {subjectPerf.map((s, i) => (
                      <RankRow key={s.id} rank={i + 1} title={s.name} subtitle={`${s.students} донишҷӯ`} score={s.avgScore} pct={s.passRate}
                        meterTone={s.avgScore != null && s.avgScore < LOW_SCORE ? "critical" : "good"} />
                    ))}
                  </div>
                )}
              </SectionPanel>
            </>
          )}
        </div>

        <div className="space-y-5">
          {rootCause && (
            <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <h3 className="text-[13px] font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Решаёбии сабаб</h3>
              <p className="text-[12.5px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{rootCause}</p>
            </div>
          )}
          <SectionPanel title="Огоҳиномаҳо" icon={ClipboardCheck} count={alerts.length}>
            {alerts.length === 0 ? <EmptyState text="Ягон огоҳинома нест" /> : (
              <div className="space-y-1">
                {alerts.map((a, i) => (
                  <div key={i} onClick={a.onClick} className={`flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl ${a.onClick ? "cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]" : ""}`}>
                    <span className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: a.severity === "critical" ? "hsl(0 84% 48%)" : a.severity === "warning" ? "hsl(38 92% 40%)" : "hsl(160 84% 30%)" }} />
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
