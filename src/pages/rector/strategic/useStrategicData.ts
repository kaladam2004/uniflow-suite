import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { avgOf, linearForecastNext } from "../performance/helpers";
import { SEMESTER_LABEL } from "../performance/types";

/**
 * useStrategicData — манбаи ягонаи ҳақиқат барои Strategic Decision &
 * Reporting Center-и Ректор (/rector/strategic-reports). Ин саҳифа аз
 * /rector/performance ФАРҚ мекунад: он "ин семестр чӣ шуд" (тактикӣ,
 * root-cause, drill то донишҷӯи мушаххас), ин ҷо "донишгоҳ дар кадом
 * самт ҳаракат мекунад" (стратегӣ, тамоми таърих, мавқеи муқоисавии
 * факултетҳо, феҳристи хатари таркибӣ). Ҳисобҳои умумӣ (тренд,
 * прогноз, ранг) аз performance/helpers ва performance/primitives
 * бидуни дуботкорӣ reuse мешаванд.
 *
 * Ягон targets/KPI-и стратегӣ дар пойгоҳи додаҳо вуҷуд надорад (санҷида
 * шуд — ҳеҷ ҷадвале ҳамчун strategic_goals вуҷуд надорад), бинобар ин
 * "пешрафт" аз рӯи самти воқеии тағйирот (беҳтар/бадтар/устувор) нишон
 * дода мешавад, на аз рӯи ҳадафи сохта.
 */

export interface StratFaculty { id: string; code: string; name_tg: string }
export interface StratStudent { id: string; faculty_id: string; status: string; admission_year: number; funding_type: string }
export interface StratResult { student_id: string; subject_id: string; semester_id: string; final_score: number | null; is_passed: boolean | null }
export interface StratSemester { id: string; type: string; start_date: string; academic_year_id: string; yearName: string; isCurrent: boolean }
export interface StratContract { student_id: string; academic_year_id: string; amount: number | null; paid_amount: number; balance_amount: number; status: string }
export interface StratRiskAlert { student_id: string; risk_level: string; is_resolved: boolean; created_at: string; semester_id: string }
export interface StratOrder { student_id: string; order_type: string; status: string; order_date: string | null; issued_at: string | null }
export interface StratCurriculum { faculty_id: string; status: string }

export function useStrategicData() {
  const { data: academicYears = [] } = useQuery({
    queryKey: ["strat-years"],
    queryFn: async () => {
      const { data } = await supabase.from("academic_years").select("id, name, start_date, is_current").order("start_date");
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["strat-semesters"],
    queryFn: async (): Promise<StratSemester[]> => {
      const { data } = await supabase.from("semesters").select("id, type, start_date, academic_year_id, is_current, academic_year:academic_years(name)").order("start_date");
      return ((data ?? []) as unknown as { id: string; type: string; start_date: string; academic_year_id: string; is_current: boolean; academic_year: { name: string } | null }[])
        .map(s => ({ id: s.id, type: s.type, start_date: s.start_date, academic_year_id: s.academic_year_id, yearName: s.academic_year?.name ?? "", isCurrent: s.is_current }));
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["strat-faculties"],
    queryFn: async (): Promise<StratFaculty[]> => {
      const { data } = await supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["strat-students"],
    queryFn: async (): Promise<StratStudent[]> => {
      const { data } = await supabase.from("students").select("id, faculty_id, status, admission_year, funding_type").is("deleted_at", null).limit(20000);
      return data ?? [];
    },
  });

  const { data: finalResults = [] } = useQuery({
    queryKey: ["strat-final-results"],
    queryFn: async (): Promise<StratResult[]> => {
      const { data } = await supabase.from("final_results").select("student_id, subject_id, semester_id, final_score, is_passed").limit(50000);
      return data ?? [];
    },
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ["strat-contracts"],
    queryFn: async (): Promise<StratContract[]> => {
      const { data } = await supabase.from("student_contracts").select("student_id, academic_year_id, amount, paid_amount, balance_amount, status").is("deleted_at", null).limit(20000);
      return (data ?? []) as StratContract[];
    },
  });

  const { data: riskAlerts = [] } = useQuery({
    queryKey: ["strat-risk-alerts"],
    queryFn: async (): Promise<StratRiskAlert[]> => {
      const { data } = await supabase.from("risk_alerts").select("student_id, risk_level, is_resolved, created_at, semester_id").limit(10000);
      return data ?? [];
    },
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["strat-orders"],
    queryFn: async (): Promise<StratOrder[]> => {
      const { data } = await supabase.from("student_orders").select("student_id, order_type, status, order_date, issued_at").is("deleted_at", null).limit(10000);
      return data ?? [];
    },
  });

  const { data: curriculumPlans = [] } = useQuery({
    queryKey: ["strat-curriculum"],
    queryFn: async (): Promise<StratCurriculum[]> => {
      const { data } = await supabase.from("curriculum_plans").select("faculty_id, status").is("deleted_at", null).limit(2000);
      return data ?? [];
    },
  });

  const { data: teacherCount = 0 } = useQuery({
    queryKey: ["strat-teacher-count"],
    queryFn: async () => {
      const { count } = await supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null);
      return count ?? 0;
    },
  });

  const isLoading = false; // ҳар query алоҳида skeleton-и худро идора мекунад дар сатҳи компонент

  /* ── Семестрҳое, ки воқеан натиҷа доранд (барои тренди воқеӣ, на ҳамаи семестрҳои холӣ) ── */
  const semestersWithData = useMemo(() => {
    const semIds = new Set(finalResults.map(r => r.semester_id));
    return semesters.filter(s => semIds.has(s.id));
  }, [semesters, finalResults]);

  const qualityTrend = useMemo(() => {
    return semestersWithData.map((s, i) => {
      const rows = finalResults.filter(r => r.semester_id === s.id && r.final_score != null);
      const passed = rows.filter(r => r.is_passed).length;
      return {
        x: i, semesterId: s.id,
        label: `${SEMESTER_LABEL[s.type] ?? s.type} ${s.yearName.slice(0, 9)}`,
        avgScore: avgOf(rows.map(r => Number(r.final_score))) ?? 0,
        passRate: rows.length > 0 ? Math.round((passed / rows.length) * 100) : 0,
      };
    });
  }, [semestersWithData, finalResults]);

  const qualityForecast = useMemo(() => linearForecastNext(qualityTrend.map(p => ({ x: p.x, y: p.avgScore }))), [qualityTrend]);

  const latestSem = qualityTrend[qualityTrend.length - 1] ?? null;
  const prevSem = qualityTrend[qualityTrend.length - 2] ?? null;

  /* ── Контингент: кохорт аз рӯи соли қабул + тақсимоти ҳолат ── */
  const cohorts = useMemo(() => {
    const byYear = new Map<number, { active: number; graduated: number; academic_leave: number; expelled: number; transferred: number; total: number }>();
    students.forEach(s => {
      const b = byYear.get(s.admission_year) ?? { active: 0, graduated: 0, academic_leave: 0, expelled: 0, transferred: 0, total: 0 };
      b.total++;
      if (s.status in b) (b as unknown as Record<string, number>)[s.status]++;
      byYear.set(s.admission_year, b);
    });
    return [...byYear.entries()].sort((a, b) => a[0] - b[0]).map(([year, b]) => ({ year, ...b }));
  }, [students]);

  const activeStudents = students.filter(s => s.status === "active");
  const attritionCount = students.filter(s => s.status === "expelled" || s.status === "academic_leave").length;
  const attritionRate = students.length > 0 ? +((attritionCount / students.length) * 100).toFixed(1) : 0;
  const contractShare = students.length > 0 ? Math.round((students.filter(s => s.funding_type === "contract").length / students.length) * 100) : 0;

  const latestCohort = cohorts[cohorts.length - 1] ?? null;
  const prevCohort = cohorts[cohorts.length - 2] ?? null;
  const cohortYoY = latestCohort && prevCohort && prevCohort.total > 0 ? Math.round(((latestCohort.total - prevCohort.total) / prevCohort.total) * 100) : null;

  /* ── Молия: сатҳи ҷамъоварӣ (ягона соли молиявии дорои маълумот) ── */
  const currentYearId = academicYears.find(y => y.is_current)?.id ?? academicYears[academicYears.length - 1]?.id;
  const currentYearContracts = contracts.filter(c => c.academic_year_id === currentYearId);
  const totalAmount = currentYearContracts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const totalPaid = currentYearContracts.reduce((s, c) => s + (Number(c.paid_amount) || 0), 0);
  const totalBalance = currentYearContracts.reduce((s, c) => s + (Number(c.balance_amount) || 0), 0);
  const collectionRate = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;

  /* ── Хатар: фаъол ва ҷиддӣ ── */
  const unresolvedRisks = riskAlerts.filter(r => !r.is_resolved);
  const criticalRisks = unresolvedRisks.filter(r => r.risk_level === "critical" || r.risk_level === "high");

  /* ── Идоракунӣ: фармонҳои дар интизор + нақшаҳои лоиҳавӣ ── */
  const pendingOrders = orders.filter(o => o.status === "draft" || o.status === "issued");
  const draftCurricula = curriculumPlans.filter(c => c.status === "draft");

  /* ── Мавқеи стратегии факултетҳо: муқоисаи бисёрбуъдӣ ── */
  const facultyPositioning = useMemo(() => {
    return faculties.map(f => {
      const facStudents = students.filter(s => s.faculty_id === f.id);
      const facStudentIds = new Set(facStudents.map(s => s.id));
      const facResults = finalResults.filter(r => facStudentIds.has(r.student_id) && r.final_score != null);
      const facPassed = facResults.filter(r => r.is_passed).length;
      const avgScore = avgOf(facResults.map(r => Number(r.final_score)));
      const passRate = facResults.length > 0 ? Math.round((facPassed / facResults.length) * 100) : null;
      const facAttrition = facStudents.filter(s => s.status === "expelled" || s.status === "academic_leave").length;
      const attritionPct = facStudents.length > 0 ? Math.round((facAttrition / facStudents.length) * 100) : 0;
      const facContracts = contracts.filter(c => facStudentIds.has(c.student_id) && c.academic_year_id === currentYearId);
      const facAmount = facContracts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
      const facPaid = facContracts.reduce((s, c) => s + (Number(c.paid_amount) || 0), 0);
      const facCollection = facAmount > 0 ? Math.round((facPaid / facAmount) * 100) : null;
      const facRisks = unresolvedRisks.filter(r => facStudentIds.has(r.student_id)).length;
      return {
        id: f.id, name: f.name_tg, code: f.code,
        studentCount: facStudents.length, avgScore, passRate, attritionPct, collectionRate: facCollection, riskCount: facRisks,
      };
    }).filter(f => f.studentCount > 0);
  }, [faculties, students, finalResults, contracts, currentYearId, unresolvedRisks]);

  /* ── Феҳристи хатари стратегӣ: омехтаи бисёрбуъдӣ (composite) ── */
  const strategicRisks = useMemo(() => {
    const flags: { severity: "warning" | "critical"; text: string }[] = [];
    facultyPositioning.forEach(f => {
      const weak: string[] = [];
      if (f.avgScore != null && f.avgScore < 60) weak.push("сифати таълим паст");
      if (f.attritionPct >= 15) weak.push(`фарсоиши ${f.attritionPct}%`);
      if (f.collectionRate != null && f.collectionRate < 60) weak.push("ҷамъоварии молиявӣ паст");
      if (f.riskCount >= 5) weak.push(`${f.riskCount} хатари фаъол`);
      if (weak.length >= 2) flags.push({ severity: "critical", text: `${f.name}: ${weak.join(" + ")}` });
      else if (weak.length === 1) flags.push({ severity: "warning", text: `${f.name}: ${weak[0]}` });
    });
    if (collectionRate < 60 && totalAmount > 0) flags.push({ severity: "critical", text: `Сатҳи умумии ҷамъоварии молиявӣ ${collectionRate}% — поёнтар аз ҳадди устуворӣ` });
    if (cohortYoY != null && cohortYoY <= -15) flags.push({ severity: "critical", text: `Қабули донишҷӯён нисбат ба соли гузашта ${cohortYoY}% коҳиш ёфт` });
    if (draftCurricula.length > 0) flags.push({ severity: "warning", text: `${draftCurricula.length} нақшаи таълимӣ ҳанӯз тасдиқ нашудааст` });
    const oldPending = pendingOrders.filter(o => o.order_date && (Date.now() - new Date(o.order_date).getTime()) / 86400000 > 14);
    if (oldPending.length > 0) flags.push({ severity: "warning", text: `${oldPending.length} фармон беш аз 14 рӯз дар интизори иҷро аст` });
    return flags.sort((a, b) => (a.severity === "critical" ? -1 : 1) - (b.severity === "critical" ? -1 : 1));
  }, [facultyPositioning, collectionRate, totalAmount, cohortYoY, draftCurricula, pendingOrders]);

  return {
    isLoading, academicYears, semesters, faculties, students, teacherCount,
    qualityTrend, qualityForecast, latestSem, prevSem,
    cohorts, latestCohort, prevCohort, cohortYoY, activeStudentsCount: activeStudents.length, attritionRate, contractShare,
    collectionRate, totalAmount, totalPaid, totalBalance,
    unresolvedRisksCount: unresolvedRisks.length, criticalRisksCount: criticalRisks.length,
    pendingOrdersCount: pendingOrders.length, draftCurriculaCount: draftCurricula.length,
    facultyPositioning, strategicRisks,
  };
}
