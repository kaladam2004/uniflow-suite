/**
 * ResultsPage — Final Results Control Center
 * Admin: dashboard always visible. Group selector = drill-down only.
 * Teacher/other: group selector prominent, matrix after selection.
 */
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Award, Download, Search, TrendingUp, Printer, BookOpen,
  Star, CheckCircle2, XCircle, X, Zap, Eye, BarChart3, Users,
  Activity, GraduationCap, Building2, AlertTriangle,
  ChevronRight, Target,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "react-i18next";
import * as XLSX from "xlsx";

/* ─── Grade system ─── */
const GRADE_CFG: Record<string, { color: string; bg: string; border: string }> = {
  A: { color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.10)", border: "hsl(221 83% 53% / 0.25)" },
  B: { color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.10)", border: "hsl(142 71% 45% / 0.25)" },
  C: { color: "hsl(262 83% 46%)", bg: "hsl(262 83% 58% / 0.10)", border: "hsl(262 83% 58% / 0.25)" },
  D: { color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)",  border: "hsl(38 92% 44% / 0.25)" },
  F: { color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.10)",   border: "hsl(0 84% 52% / 0.25)" },
};
const GRADE_LEGEND = [
  { g: "A", range: "90–100", label: "Аъло"   },
  { g: "B", range: "76–89",  label: "Хуб"    },
  { g: "C", range: "70–75",  label: "Қонеъ"  },
  { g: "D", range: "50–69",  label: "Заиф"   },
  { g: "F", range: "0–49",   label: "Норасо" },
];
const GRADE_KEYS = ["A", "B", "C", "D", "F"] as const;

function gs(grade?: string | null) {
  if (!grade) return { color: "hsl(var(--muted-foreground)/0.35)", bg: "transparent", border: "transparent" };
  return GRADE_CFG[grade[0].toUpperCase()] ?? { color: "hsl(var(--muted-foreground))", bg: "transparent", border: "transparent" };
}
function scoreGrade(v: number): string {
  if (v >= 90) return "A"; if (v >= 76) return "B"; if (v >= 70) return "C"; if (v >= 50) return "D"; return "F";
}
function sInit(p: any) {
  return `${(p?.last_name?.[0] ?? "").toUpperCase()}${(p?.first_name?.[0] ?? "").toUpperCase()}`;
}
function relTime(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins} дақ. пеш`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} соат пеш`;
  return `${Math.floor(hrs / 24)} рӯз пеш`;
}

type TabKey = "all" | "passed" | "failed" | "at_risk" | "top";

/* ══════════════════════════════════════════════════════════════════════ */
export default function ResultsPage() {
  useTranslation();
  const labels  = useEnumLabels();
  const { hasAnyRole } = useAuth();
  const isSuperAdmin = hasAnyRole(["super_admin", "rector", "academic_council"]);
  const isDean = hasAnyRole(["dean", "vice_dean"]) && !isSuperAdmin;
  const isAdmin = isSuperAdmin || isDean;

  /* ── State ── */
  const [semesterId,    setSemesterId]    = useState("current");
  const [facultyId,     setFacultyId]     = useState("all");
  const [groupId,       setGroupId]       = useState("");
  const [search,        setSearch]        = useState("");
  const [tab,           setTab]           = useState<TabKey>("all");
  const [filterGrade,   setFilterGrade]   = useState("all");
  const [selectedIds,   setSelectedIds]   = useState<Set<string>>(new Set());
  const [detailStudent, setDetailStudent] = useState<any>(null);

  /* ── Reference queries ── */
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-results"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters").select("id, type, is_current")
        .order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-results"],
    queryFn: async () => {
      const { data } = await supabase
        .from("faculties").select("id, name_tg")
        .is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: myFacultyId } = useQuery({
    queryKey: ["my-dean-faculty-results"],
    enabled: isDean,
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u?.user) return null;
      const { data: roles } = await supabase.from("user_roles").select("faculty_id").eq("user_id", u.user.id).in("role", ["dean", "vice_dean"]).is("revoked_at", null);
      return roles?.[0]?.faculty_id ?? null;
    },
  });

  const effectiveFacultyId = isDean ? (myFacultyId || "") : facultyId;

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-results", effectiveFacultyId],
    enabled: !isDean || !!myFacultyId,
    queryFn: async () => {
      let q = supabase.from("groups")
        .select("id, name, code, faculty_id")
        .is("deleted_at", null).eq("is_active", true).order("name");
      if (effectiveFacultyId && effectiveFacultyId !== "all") q = q.eq("faculty_id", effectiveFacultyId);
      const { data } = await q;
      return data ?? [];
    },
  });

  const selectedSemId = useMemo(() => {
    if (semesterId === "current")
      return (semesters as any[]).find((s: any) => s.is_current)?.id ?? (semesters as any[])[0]?.id;
    return semesterId;
  }, [semesterId, semesters]);

  /* ── Overview data (admin only, always fetched) ── */
  const { data: ovData, isLoading: ovLoading } = useQuery({
    queryKey: ["results-overview", selectedSemId, effectiveFacultyId],
    enabled: !!selectedSemId && isAdmin && (!isDean || !!myFacultyId),
    queryFn: async () => {
      let q = supabase
        .from("final_results")
        .select("student_id, subject_id, final_score, letter_grade, updated_at, student:students!inner(faculty_id)")
        .eq("semester_id", selectedSemId!);

      if (effectiveFacultyId && effectiveFacultyId !== "all") {
        q = q.eq("student.faculty_id", effectiveFacultyId);
      }

      const { data: results } = await q;

      if (!results?.length) return null;

      const stuIds = [...new Set(results.map((r: any) => r.student_id))];
      const { data: students, error: stuError } = await supabase
        .from("students")
        .select("id, group_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)")
        .in("id", stuIds);

      if (stuError) console.error("Students fetch error:", stuError);

      const grpIds = [...new Set((students ?? []).map((s: any) => s.group_id).filter(Boolean))] as string[];
      const { data: grps } = await supabase
        .from("groups").select("id, name, code, faculty_id").in("id", grpIds);

      const facIds = [...new Set((grps ?? []).map((g: any) => g.faculty_id).filter(Boolean))] as string[];
      const { data: facs } = await supabase
        .from("faculties").select("id, name_tg").in("id", facIds);

      const subIds = [...new Set(results.map((r: any) => r.subject_id).filter(Boolean))] as string[];
      const { data: subs } = subIds.length
        ? await supabase.from("subjects").select("id, code, name_tg").in("id", subIds.slice(0, 120))
        : { data: [] };

      return {
        results: results ?? [],
        students: students ?? [],
        groups: grps ?? [],
        faculties: facs ?? [],
        subjects: subs ?? [],
      };
    },
  });

  /* ── Computed stats ── */
  const stats = useMemo(() => {
    if (!ovData) return null;
    const { results, students, groups: grps, faculties: facs, subjects: subs } = ovData;

    const stuMap = new Map(students.map((s: any) => [s.id, s]));
    const grpMap = new Map(grps.map((g: any) => [g.id, g]));
    const facMap = new Map(facs.map((f: any) => [f.id, f]));
    const subMap = new Map(subs.map((s: any) => [s.id, s]));

    /* filter by group if selected */
    const activeIds = groupId
      ? new Set(students.filter((s: any) => s.group_id === groupId).map((s: any) => s.id))
      : null;
    const fr = activeIds ? results.filter((r: any) => activeIds.has(r.student_id)) : results;

    /* per-student aggregates */
    const byStu: Record<string, { scores: number[]; hasF: boolean; s: any; g: any; f: any }> = {};
    fr.forEach((r: any) => {
      if (!byStu[r.student_id]) {
        const s = stuMap.get(r.student_id);
        const g = grpMap.get(s?.group_id);
        const f = facMap.get(g?.faculty_id);
        byStu[r.student_id] = { scores: [], hasF: false, s, g, f };
      }
      if (r.final_score != null) byStu[r.student_id].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || (r.final_score != null && Number(r.final_score) < 50))
        byStu[r.student_id].hasF = true;
    });

    const avgs = Object.entries(byStu).map(([id, d]) => ({
      id, avg: d.scores.length ? d.scores.reduce((a, b) => a + b, 0) / d.scores.length : 0,
      hasF: d.hasF, s: d.s, g: d.g, f: d.f,
    }));

    /* grade distribution */
    const dist: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    fr.forEach((r: any) => {
      const k = r.letter_grade?.[0]?.toUpperCase();
      if (k && dist[k] !== undefined) dist[k]++;
    });
    const distTotal = Object.values(dist).reduce((a, b) => a + b, 0);

    /* KPI */
    const scored = avgs.filter(a => a.avg > 0);
    const classAvg = scored.length ? scored.reduce((a, s) => a + s.avg, 0) / scored.length : 0;
    const kpi = {
      total:  avgs.length,
      classAvg,
      passed: avgs.filter(a => !a.hasF && a.avg >= 50).length,
      failed: avgs.filter(a => a.hasF).length,
      atRisk: avgs.filter(a => !a.hasF && a.avg > 0 && a.avg < 65).length,
      top:    avgs.filter(a => a.avg >= 90).length,
    };

    /* faculty ranking */
    const byFac: Record<string, { name: string; scores: number[]; total: number; passed: number; failed: number }> = {};
    avgs.forEach(a => {
      const fId = a.f?.id; if (!fId) return;
      if (!byFac[fId]) byFac[fId] = { name: a.f.name_tg, scores: [], total: 0, passed: 0, failed: 0 };
      byFac[fId].total++;
      if (a.avg > 0) byFac[fId].scores.push(a.avg);
      if (!a.hasF && a.avg >= 50) byFac[fId].passed++;
      if (a.hasF) byFac[fId].failed++;
    });
    const facRank = Object.values(byFac)
      .map(f => ({ ...f, avg: f.scores.length ? f.scores.reduce((a,b)=>a+b,0)/f.scores.length : 0 }))
      .sort((a, b) => b.avg - a.avg);

    /* group ranking */
    const byGrp: Record<string, { name: string; scores: number[]; total: number; failed: number }> = {};
    avgs.forEach(a => {
      const gId = a.g?.id; if (!gId) return;
      if (!byGrp[gId]) byGrp[gId] = { name: a.g.name, scores: [], total: 0, failed: 0 };
      byGrp[gId].total++;
      if (a.avg > 0) byGrp[gId].scores.push(a.avg);
      if (a.hasF) byGrp[gId].failed++;
    });
    const grpRank = Object.values(byGrp)
      .map(g => ({ ...g, avg: g.scores.length ? g.scores.reduce((a,b)=>a+b,0)/g.scores.length : 0 }))
      .sort((a, b) => b.avg - a.avg).slice(0, 10);

    /* top performers / at-risk */
    const topPerf = avgs.filter(a => a.avg > 0 && a.s).sort((a,b) => b.avg - a.avg).slice(0, 8);
    const atRiskL = avgs.filter(a => (a.hasF || (a.avg > 0 && a.avg < 65)) && a.s).sort((a,b) => a.avg - b.avg).slice(0, 8);

    /* recent activity */
    const recent = [...fr]
      .filter((r: any) => r.updated_at)
      .sort((a: any, b: any) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 7)
      .map((r: any) => {
        const stu = stuMap.get(r.student_id);
        const p = stu?.profile as any;
        return {
          ...r,
          name: p ? `${p.last_name} ${p.first_name}` : "—",
          subCode: (subMap.get(r.subject_id) as any)?.code ?? "—",
        };
      });

    /* AI insight */
    const best  = facRank[0];
    const worst = facRank[facRank.length - 1];
    const ai = kpi.total > 0
      ? `${kpi.total} нафар · Миёна: ${classAvg.toFixed(1)} · ${kpi.top} Аъло · ${kpi.failed} Норасо · ${kpi.atRisk} Хатар${best ? ` · Беҳт: ${best.name} (${best.avg.toFixed(1)})` : ""}${worst && worst !== best ? ` · Заиф: ${worst.name} (${worst.avg.toFixed(1)})` : ""}`
      : null;

    return { kpi, dist, distTotal, facRank, grpRank, topPerf, atRiskL, recent, ai };
  }, [ovData, groupId]);

  /* ── Matrix query (drill-down) ── */
  const { data: rd, isLoading: matLoading } = useQuery({
    queryKey: ["results-matrix", groupId, selectedSemId],
    enabled: !!groupId && !!selectedSemId,
    queryFn: async () => {
      const { data: students, error: stuError2 } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(user_id, first_name, last_name, avatar_url)")
        .eq("group_id", groupId).is("deleted_at", null);

      if (stuError2) console.error("Matrix students error:", stuError2);

      if (!students?.length) return { students: [], subjects: [], matrix: [] };

      const stuIds = students.map((s: any) => s.id);
      const { data: finalResults } = await supabase
        .from("final_results").select("*")
        .in("student_id", stuIds).eq("semester_id", selectedSemId!);

      const usedSubIds = Array.from(new Set((finalResults ?? []).map((r: any) => r.subject_id)));
      const { data: subjects } = usedSubIds.length
        ? await supabase.from("subjects").select("id, code, name_tg, name_ru").in("id", usedSubIds)
        : { data: [] };

      const matrix = students.map((s: any) => {
        const bySubject: Record<string, any> = {};
        let total = 0, count = 0;
        (finalResults ?? []).filter((r: any) => r.student_id === s.id).forEach((r: any) => {
          bySubject[r.subject_id] = r;
          if (r.final_score != null) { total += Number(r.final_score); count++; }
        });
        const avg  = count > 0 ? total / count : 0;
        const hasF = Object.values(bySubject).some((r: any) =>
          r.letter_grade === "F" || (r.final_score != null && Number(r.final_score) < 50));
        return { student: s, results: bySubject, final_avg: avg, has_f: hasF };
      });
      matrix.sort((a: any, b: any) => {
        const nA = `${(a.student.profile as any)?.last_name ?? ""} ${(a.student.profile as any)?.first_name ?? ""}`;
        const nB = `${(b.student.profile as any)?.last_name ?? ""} ${(b.student.profile as any)?.first_name ?? ""}`;
        return nA.localeCompare(nB);
      });
      return { students, subjects: subjects ?? [], matrix };
    },
  });

  /* ── Matrix filter ── */
  const processed = useMemo(() => {
    if (!rd?.matrix) return [];
    return rd.matrix.filter((m: any) => {
      if (tab === "passed"  && (m.has_f || m.final_avg === 0))  return false;
      if (tab === "failed"  && !m.has_f)                        return false;
      if (tab === "at_risk" && (m.has_f || m.final_avg === 0 || m.final_avg >= 65)) return false;
      if (tab === "top"     && m.final_avg < 90)                return false;
      if (filterGrade !== "all") {
        if (!Object.values(m.results).some((r: any) => r.letter_grade === filterGrade)) return false;
      }
      if (search.trim()) {
        const p = m.student.profile as any;
        if (!`${p?.first_name ?? ""} ${p?.last_name ?? ""} ${m.student.student_id_number ?? ""}`
          .toLowerCase().includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [rd, tab, filterGrade, search]);

  const matTabs = [
    { key: "all"     as TabKey, label: "Ҳама",        count: rd?.matrix?.length ?? 0 },
    { key: "passed"  as TabKey, label: "Қабул",       count: rd?.matrix?.filter((m:any)=>!m.has_f&&m.final_avg>=50).length ?? 0, col: "hsl(142 71% 34%)" },
    { key: "failed"  as TabKey, label: "Нагузашт",    count: rd?.matrix?.filter((m:any)=>m.has_f).length ?? 0, col: "hsl(0 84% 42%)" },
    { key: "at_risk" as TabKey, label: "Хатар",       count: rd?.matrix?.filter((m:any)=>!m.has_f&&m.final_avg>0&&m.final_avg<65).length ?? 0, col: "hsl(38 92% 32%)" },
    { key: "top"     as TabKey, label: "Аъло (≥90)",  count: rd?.matrix?.filter((m:any)=>m.final_avg>=90).length ?? 0, col: "hsl(221 83% 53%)" },
  ];

  const allSel = processed.length > 0 && processed.every((m: any) => selectedIds.has(m.student.id));
  const selGrpName = (groups as any[]).find((g:any) => g.id === groupId)?.name ?? "";

  /* ── Export group matrix → Excel ── */
  const exportCSV = (rows?: any[]) => {
    const m = rows ?? processed;
    if (!m.length || !rd?.subjects) return;
    const subs = rd.subjects as any[];

    const headerRow = ["№", "Донишҷӯ", "ID", ...subs.map((s:any) => s.code), "Миёна", "Умумӣ"];
    const dataRows  = m.map((row: any, i: number) => {
      const p    = row.student.profile as any;
      const cols = subs.map((s:any) => {
        const r = row.results[s.id];
        return r ? `${r.final_score?.toFixed(1) ?? "—"} / ${r.letter_grade ?? "—"}` : "—";
      });
      return [i + 1, `${p?.last_name ?? ""} ${p?.first_name ?? ""}`, row.student.student_id_number ?? "", ...cols, row.final_avg > 0 ? Number(row.final_avg.toFixed(2)) : "—", scoreGrade(row.final_avg)];
    });

    const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
    ws["!cols"] = [
      { wch: 4 }, { wch: 26 }, { wch: 14 },
      ...subs.map(() => ({ wch: 13 })),
      { wch: 8 }, { wch: 7 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, selGrpName || "Натиҷаҳо");
    XLSX.writeFile(wb, `Натиҷаҳо_${selGrpName || "гурӯҳ"}.xlsx`);
    toast.success("Excel файл тайёр аст");
  };

  /* ── Export all (overview) → Excel ── */
  const exportAllCSV = () => {
    if (!ovData?.results?.length || !stats) { toast.error("Маълумот нест"); return; }
    const stuMap = new Map(ovData.students.map((s: any) => [s.id, s]));
    const grpMap = new Map(ovData.groups.map((g: any) => [g.id, g]));
    const facMap = new Map(ovData.faculties.map((f: any) => [f.id, f]));
    const byS: Record<string, { scores: number[]; hasF: boolean }> = {};
    ovData.results.forEach((r: any) => {
      if (!byS[r.student_id]) byS[r.student_id] = { scores: [], hasF: false };
      if (r.final_score != null) byS[r.student_id].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || (r.final_score != null && Number(r.final_score) < 50)) byS[r.student_id].hasF = true;
    });

    const headerRow = ["Насаб ва Ном", "Рақами донишҷӯ", "Гурӯҳ", "Факултет", "Миёна", "Баҳо", "Ҳолат"];
    const dataRows  = Object.entries(byS).map(([stuId, d]) => {
      const stu    = stuMap.get(stuId);
      const p      = stu?.profile as any;
      const grp    = grpMap.get(stu?.group_id);
      const fac    = facMap.get(grp?.faculty_id);
      const avg    = d.scores.length ? d.scores.reduce((a: number, b: number) => a + b, 0) / d.scores.length : 0;
      const grade  = avg > 0 ? scoreGrade(avg) : "—";
      const status = d.hasF ? "Нагузашт" : avg >= 50 ? "Қабул" : avg > 0 ? "Хатар" : "—";
      return [
        `${p?.last_name ?? ""} ${p?.first_name ?? ""}`.trim(),
        stu?.student_id_number ?? "",
        grp?.name ?? "",
        fac?.name_tg ?? "",
        avg > 0 ? Number(avg.toFixed(2)) : "—",
        grade,
        status,
      ];
    });

    const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
    ws["!cols"] = [{ wch: 26 }, { wch: 14 }, { wch: 12 }, { wch: 28 }, { wch: 8 }, { wch: 7 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Натиҷаҳо");
    XLSX.writeFile(wb, "Натиҷаҳо_умумӣ.xlsx");
    toast.success(`${dataRows.length} нафар содир шуд`);
  };

  /* ── Print results ── */
  const printResults = () => {
    // Every value below can originate from user-entered data (group names,
    // student names, subject codes), so it is HTML-escaped before it is
    // written into the print document.
    const esc = (v: unknown) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const semLabel = semesterId === "current"
      ? "Семестри ҷорӣ"
      : labels.semesterType((semesters as any[]).find((s: any) => s.id === semesterId)?.type as any) ?? "—";

    const kpiHTML = stats?.kpi ? `
      <div class="kpi-row">
        <div class="kpi-item"><div class="val">${esc(stats.kpi.total)}</div><div class="lbl">Ҳамагӣ</div></div>
        <div class="kpi-item"><div class="val">${esc(stats.kpi.classAvg.toFixed(1))}</div><div class="lbl">Миёна</div></div>
        <div class="kpi-item passed"><div class="val">${esc(stats.kpi.passed)}</div><div class="lbl">Қабул</div></div>
        <div class="kpi-item failed"><div class="val">${esc(stats.kpi.failed)}</div><div class="lbl">Нагузашт</div></div>
        <div class="kpi-item top"><div class="val">${esc(stats.kpi.top)}</div><div class="lbl">Аъло (≥90)</div></div>
      </div>` : "";

    let matHTML = "";
    if (rd?.matrix?.length && groupId) {
      const subs = rd.subjects as any[];
      matHTML = `
        <h2 style="margin:20px 0 8px;font-size:14px">Гурӯҳ: ${esc(selGrpName)}</h2>
        <table>
          <thead><tr>
            <th>#</th><th>Донишҷӯ</th><th>ID</th>
            ${subs.map((s: any) => `<th>${esc(s.code)}</th>`).join("")}
            <th>Миёна</th><th>Баҳо</th>
          </tr></thead>
          <tbody>
            ${(rd.matrix as any[]).map((m: any, i: number) => {
              const p   = m.student.profile as any;
              const g   = scoreGrade(m.final_avg);
              return `<tr class="grade-${esc(g)}${m.has_f ? " fail-row" : ""}">
                <td>${i + 1}</td>
                <td>${esc(p?.last_name ?? "")} ${esc(p?.first_name ?? "")}</td>
                <td class="mono">${esc(m.student.student_id_number ?? "")}</td>
                ${subs.map((s: any) => {
                  const r = m.results[s.id];
                  const lg = r?.letter_grade ?? "";
                  return `<td class="grade-${esc(lg)}">${r ? `${esc(r.final_score?.toFixed(1) ?? "—")} / <b>${esc(lg || "—")}</b>` : "—"}</td>`;
                }).join("")}
                <td class="avg-cell grade-${esc(g)}">${m.final_avg > 0 ? esc(m.final_avg.toFixed(1)) : "—"}</td>
                <td class="grade-${esc(g)}"><b>${esc(g)}</b></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>`;
    } else if (stats?.facRank?.length) {
      matHTML = `
        <h2 style="margin:20px 0 8px;font-size:14px">Рейтинги факултетҳо</h2>
        <table>
          <thead><tr><th>#</th><th>Факултет</th><th>Донишҷӯён</th><th>Миёна</th><th>Қабул</th><th>Нагузашт</th></tr></thead>
          <tbody>
            ${stats.facRank.map((f: any, i: number) => `
              <tr><td>${i+1}</td><td>${esc(f.name)}</td><td>${esc(f.total)}</td><td><b>${esc(f.avg.toFixed(1))}</b></td><td style="color:#1a6e32">${esc(f.passed)}</td><td style="color:#b00">${esc(f.failed)}</td></tr>
            `).join("")}
          </tbody>
        </table>`;
    }

    const w = window.open("", "_blank");
    if (!w) { toast.error("Браузер popup-ро манъ кардааст"); return; }
    w.document.write(`<!DOCTYPE html><html><head>
      <meta charset="utf-8">
      <title>Натиҷаҳо · ${esc(selGrpName || "Умумӣ")} · ${esc(semLabel)}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:'Segoe UI',Arial,sans-serif;font-size:11px;color:#111;padding:20px}
        h1{font-size:17px;font-weight:900;margin-bottom:3px}
        .meta{font-size:10px;color:#666;margin-bottom:14px}
        .kpi-row{display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap}
        .kpi-item{background:#f4f6ff;border:1px solid #dde;border-radius:8px;padding:8px 14px;min-width:80px}
        .kpi-item.passed{background:#f0fff4;border-color:#b2dfca}.kpi-item.failed{background:#fff0f0;border-color:#ffcdd2}.kpi-item.top{background:#fffde7;border-color:#ffe082}
        .kpi-item .val{font-size:20px;font-weight:900;color:#1a3fbf}.kpi-item.passed .val{color:#1a6e32}.kpi-item.failed .val{color:#b00}.kpi-item.top .val{color:#7a5200}
        .kpi-item .lbl{font-size:9px;color:#666;margin-top:2px}
        table{width:100%;border-collapse:collapse;margin-top:4px}
        th{background:#f0f2fa;border:1px solid #ccc;padding:5px 7px;text-align:left;font-size:10px;font-weight:700;white-space:nowrap}
        td{border:1px solid #ddd;padding:4px 7px;font-size:10px}
        tr:nth-child(even){background:#fafafa}
        .mono{font-family:monospace}
        .avg-cell{font-weight:900}
        .fail-row{background:#fff5f5!important}
        .grade-A{color:#1a3fbf}.grade-B{color:#1a6e32}.grade-C{color:#5b2e9e}.grade-D{color:#7a5200}.grade-F{color:#b00;background:#fff5f5}
        @media print{body{padding:8px}@page{margin:10mm}}
      </style>
    </head><body>
      <h1>Final Results Control Center</h1>
      <p class="meta">${esc(selGrpName || "Ҳамаи гурӯҳҳо")} · ${esc(semLabel)} · ${new Date().toLocaleDateString("ru-RU")}</p>
      ${kpiHTML}
      ${matHTML}
      <script>window.onload=()=>setTimeout(()=>window.print(),400)</script>
    </body></html>`);
    w.document.close();
  };

  /* ════════════════════════ RENDER ════════════════════════ */
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col"
      style={{ minHeight: "calc(100vh - 56px)" }}>

      {/* ─── HEADER ─── */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4 flex-wrap"
        style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>Академик назорат</p>
          <h1 className="text-[22px] font-black leading-tight"
            style={{ color: "hsl(var(--foreground))" }}>
            Final Results Control Center
          </h1>
          {stats?.kpi && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <HChip label="Ҳамагӣ"  value={stats.kpi.total}   color="hsl(var(--muted-foreground))" bg="hsl(var(--muted)/0.5)" />
              <HChip label="Қабул"   value={stats.kpi.passed}  color="hsl(142 71% 34%)" bg="hsl(142 71% 45%/0.10)" />
              {stats.kpi.failed > 0 && <HChip label="Норасо" value={stats.kpi.failed} color="hsl(0 84% 42%)" bg="hsl(0 84% 52%/0.10)" />}
              {stats.kpi.atRisk > 0 && <HChip label="Хатар"  value={stats.kpi.atRisk} color="hsl(38 92% 32%)" bg="hsl(38 92% 44%/0.10)" />}
              <HChip label="Аъло"    value={stats.kpi.top}     color="hsl(221 83% 53%)" bg="hsl(221 83% 53%/0.10)" />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
          <div style={{ minWidth: 140 }}>
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold"
                style={{ background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current" className="text-xs font-bold">★ Ҷорӣ</SelectItem>
                {(semesters as any[]).map((s: any) => (
                  <SelectItem key={s.id} value={s.id} className="text-xs">
                    {labels.semesterType(s.type as any)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <button onClick={() => exportCSV()} disabled={!groupId || !processed.length}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold disabled:opacity-40"
            style={{ border:"1px solid hsl(var(--border))", background:"hsl(var(--card))", color:"hsl(var(--foreground))" }}>
            <Download style={{ width:13, height:13 }} />Excel
          </button>
          <button onClick={() => window.print()} disabled={!groupId || !processed.length}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold disabled:opacity-40"
            style={{ background:"hsl(221 83% 53%)", color:"white" }}>
            <Printer style={{ width:13, height:13 }} />Чоп
          </button>
        </div>
      </div>

      {/* ─── BODY ─── */}
      <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5 space-y-5">

        {/* ══ ADMIN DASHBOARD (always visible) ══ */}
        {isAdmin && (
          <>
            {/* AI Insight */}
            <div className="rounded-2xl px-5 py-3.5 flex items-center gap-3"
              style={{ background:"linear-gradient(135deg,hsl(221 83%53%/0.07) 0%,hsl(262 83%58%/0.05) 100%)", border:"1px solid hsl(221 83%53%/0.18)" }}>
              <div style={{ width:30, height:30, borderRadius:10, background:"hsl(221 83% 53%)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <Zap style={{ width:13, height:13, color:"white" }} />
              </div>
              {ovLoading
                ? <div className="h-3 rounded-full animate-pulse flex-1" style={{ background:"hsl(var(--muted))" }} />
                : stats?.ai
                  ? <p style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))", lineHeight:1.5 }}>{stats.ai}</p>
                  : <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>Натиҷаҳо ворид нашудааст</p>}
            </div>

            {/* KPI 5 cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {ovLoading
                ? Array.from({length:5}).map((_,i)=>(
                    <div key={i} className="rounded-2xl animate-pulse" style={{ height:72, background:"hsl(var(--muted)/0.4)" }} />
                  ))
                : stats?.kpi ? (<>
                    <RKpi icon={Users}        label="Ҳамагӣ донишҷӯён"  value={stats.kpi.total}               color="hsl(var(--foreground))"  bg="hsl(var(--muted)/0.5)" />
                    <RKpi icon={TrendingUp}   label="Миёнаи синф"        value={stats.kpi.classAvg.toFixed(1)}  color="hsl(221 83% 53%)"        bg="hsl(221 83% 53%/0.08)" />
                    <RKpi icon={CheckCircle2} label="Қабул шуданд"       value={stats.kpi.passed}              color="hsl(142 71% 34%)"        bg="hsl(142 71% 45%/0.08)" />
                    <RKpi icon={XCircle}      label="Нагузаштанд"        value={stats.kpi.failed}              color={stats.kpi.failed>0?"hsl(0 84% 42%)":"hsl(var(--muted-foreground))"} bg={stats.kpi.failed>0?"hsl(0 84% 52%/0.08)":"hsl(var(--muted)/0.4)"} />
                    <RKpi icon={Star}         label="Аъло (≥90)"         value={stats.kpi.top}                 color="hsl(38 92% 32%)"         bg="hsl(38 92% 44%/0.08)" />
                  </>) : null}
            </div>

            {/* Grade distribution bar */}
            {!ovLoading && stats && stats.distTotal > 0 && (
              <div className="rounded-2xl px-5 py-4"
                style={{ background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest"
                    style={{ color:"hsl(var(--muted-foreground))" }}>
                    Тақсимоти баҳоҳо · {stats.distTotal} натиҷа
                  </p>
                  <BarChart3 style={{ width:14, height:14, color:"hsl(var(--muted-foreground))" }} />
                </div>
                <div style={{ display:"flex", borderRadius:8, overflow:"hidden", height:24, marginBottom:10 }}>
                  {GRADE_KEYS.map(k => {
                    const cnt = stats.dist[k] ?? 0;
                    const pct = (cnt / stats.distTotal) * 100;
                    return pct > 0 ? (
                      <div key={k} title={`${GRADE_LEGEND.find(l=>l.g===k)?.label}: ${cnt}`}
                        style={{ width:`${pct}%`, background:GRADE_CFG[k].color, display:"flex", alignItems:"center", justifyContent:"center", transition:"width 0.5s" }}>
                        {pct > 6 && <span style={{ fontSize:9, fontWeight:900, color:"white" }}>{k}</span>}
                      </div>
                    ) : null;
                  })}
                </div>
                <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
                  {GRADE_LEGEND.map(l => {
                    const cnt = stats.dist[l.g] ?? 0;
                    const pct = stats.distTotal > 0 ? ((cnt/stats.distTotal)*100).toFixed(0) : "0";
                    return (
                      <div key={l.g} style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <span style={{ width:8, height:8, borderRadius:3, background:GRADE_CFG[l.g].color, flexShrink:0 }} />
                        <span style={{ fontSize:11, fontWeight:800, color:GRADE_CFG[l.g].color }}>{l.g}</span>
                        <span style={{ fontSize:11, color:"hsl(var(--foreground))" }}>{cnt}</span>
                        <span style={{ fontSize:10, color:"hsl(var(--muted-foreground))" }}>({pct}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Faculty + Group ranking */}
            {!ovLoading && stats && (
              <div id="frcc-faculty" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Faculty ranking */}
                <div className="rounded-2xl overflow-hidden" style={{ border:"1px solid hsl(var(--border))" }}>
                  <div className="px-5 py-3 flex items-center gap-2"
                    style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
                    <Building2 style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Рейтинги факултетҳо</p>
                  </div>
                  <div style={{ background:"hsl(var(--background))" }}>
                    {stats.facRank.length === 0
                      ? <p style={{ padding:"20px", fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Маълумот нест</p>
                      : stats.facRank.map((f: any, i: number) => {
                        const g = gs(scoreGrade(f.avg));
                        const maxA = stats.facRank[0]?.avg ?? 100;
                        return (
                          <div key={f.name} style={{ padding:"10px 16px", borderBottom:i<stats.facRank.length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:10 }}>
                            <span style={{ width:20, fontSize:10, fontWeight:900, color:"hsl(var(--muted-foreground))", flexShrink:0 }}>#{i+1}</span>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</p>
                              <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:3 }}>
                                <div style={{ flex:1, height:4, borderRadius:2, background:"hsl(var(--muted))" }}>
                                  <div style={{ height:"100%", width:`${(f.avg/maxA)*100}%`, borderRadius:2, background:g.color, transition:"width 0.5s" }} />
                                </div>
                                <span style={{ fontSize:9, color:"hsl(var(--muted-foreground))", flexShrink:0 }}>{f.total} нафар</span>
                              </div>
                            </div>
                            <div style={{ textAlign:"right", flexShrink:0 }}>
                              <p style={{ fontSize:14, fontWeight:900, color:g.color, lineHeight:1 }}>{f.avg.toFixed(1)}</p>
                              {f.failed>0 && <span style={{ fontSize:9, color:"hsl(0 84% 42%)" }}>⚠ {f.failed}</span>}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Group ranking */}
                <div className="rounded-2xl overflow-hidden" style={{ border:"1px solid hsl(var(--border))" }}>
                  <div className="px-5 py-3 flex items-center gap-2"
                    style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
                    <GraduationCap style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Рейтинги гурӯҳҳо</p>
                  </div>
                  <div style={{ background:"hsl(var(--background))" }}>
                    {stats.grpRank.length === 0
                      ? <p style={{ padding:"20px", fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Маълумот нест</p>
                      : stats.grpRank.map((gr: any, i: number) => {
                        const g   = gs(scoreGrade(gr.avg));
                        const maxA = stats.grpRank[0]?.avg ?? 100;
                        const isAct = gr.name === selGrpName;
                        return (
                          <div key={gr.name} style={{ padding:"9px 16px", borderBottom:i<stats.grpRank.length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:10, background:isAct?"hsl(221 83%53%/0.05)":"transparent" }}>
                            <span style={{ width:20, fontSize:10, fontWeight:900, color:"hsl(var(--muted-foreground))", flexShrink:0 }}>#{i+1}</span>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:12, fontWeight:isAct?800:700, color:isAct?"hsl(221 83%53%)":"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{gr.name}</p>
                              <div style={{ height:3, borderRadius:2, background:"hsl(var(--muted))", marginTop:4 }}>
                                <div style={{ height:"100%", width:`${(gr.avg/maxA)*100}%`, borderRadius:2, background:g.color }} />
                              </div>
                            </div>
                            <span style={{ fontSize:13, fontWeight:900, color:g.color, flexShrink:0 }}>{gr.avg.toFixed(1)}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* Top Performers + At Risk */}
            {!ovLoading && stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Top */}
                <div className="rounded-2xl overflow-hidden" style={{ border:"1px solid hsl(var(--border))" }}>
                  <div className="px-5 py-3 flex items-center gap-2"
                    style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
                    <Star style={{ width:13, height:13, color:"hsl(221 83%53%)" }} />
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Топ донишҷӯён</p>
                    <span style={{ marginLeft:"auto", fontSize:10, fontWeight:800, padding:"1px 6px", borderRadius:6, background:"hsl(221 83%53%/0.10)", color:"hsl(221 83%53%)" }}>{stats.topPerf.length}</span>
                  </div>
                  <div style={{ background:"hsl(var(--background))" }}>
                    {stats.topPerf.length === 0
                      ? <p style={{ padding:"20px", fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Маълумот нест</p>
                      : stats.topPerf.map((a: any, i: number) => {
                        const p = a.s?.profile as any;
                        return (
                          <div key={a.id} style={{ padding:"9px 16px", borderBottom:i<stats.topPerf.length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:10 }}>
                            <span style={{ width:18, fontSize:11, fontWeight:900, color:i===0?"hsl(38 92%32%)":"hsl(var(--muted-foreground))", flexShrink:0 }}>{i+1}</span>
                            <Avatar style={{ width:28, height:28, borderRadius:9, flexShrink:0 }}>
                              <AvatarImage src={p?.avatar_url} />
                              <AvatarFallback style={{ fontSize:9, fontWeight:800, borderRadius:9, background:"hsl(221 83%53%/0.10)", color:"hsl(221 83%53%)" }}>{sInit(p)}</AvatarFallback>
                            </Avatar>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p?.last_name} {p?.first_name}</p>
                              <p style={{ fontSize:9, color:"hsl(var(--muted-foreground))" }}>{a.g?.name ?? "—"}</p>
                            </div>
                            <div style={{ textAlign:"right", flexShrink:0 }}>
                              <p style={{ fontSize:14, fontWeight:900, color:"hsl(221 83%53%)", lineHeight:1 }}>{a.avg.toFixed(1)}</p>
                              <span style={{ fontSize:9, fontWeight:800, padding:"1px 5px", borderRadius:5, background:"hsl(221 83%53%/0.10)", color:"hsl(221 83%53%)" }}>A</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* At Risk */}
                <div className="rounded-2xl overflow-hidden" style={{ border:"1px solid hsl(var(--border))" }}>
                  <div className="px-5 py-3 flex items-center gap-2"
                    style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
                    <AlertTriangle style={{ width:13, height:13, color:"hsl(0 84%42%)" }} />
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Дар хатар</p>
                    {stats.kpi.failed + stats.kpi.atRisk > 0 && (
                      <span style={{ marginLeft:"auto", fontSize:10, fontWeight:800, padding:"1px 6px", borderRadius:6, background:"hsl(0 84%52%/0.10)", color:"hsl(0 84%42%)" }}>
                        {stats.kpi.failed + stats.kpi.atRisk}
                      </span>
                    )}
                  </div>
                  <div style={{ background:"hsl(var(--background))" }}>
                    {stats.atRiskL.length === 0
                      ? (
                        <div style={{ padding:"24px 20px", textAlign:"center" }}>
                          <CheckCircle2 style={{ width:24, height:24, color:"hsl(142 71%34%)", margin:"0 auto 6px" }} />
                          <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>Хатари мушоҳида нашудааст</p>
                        </div>
                      )
                      : stats.atRiskL.map((a: any, i: number) => {
                        const p = a.s?.profile as any;
                        return (
                          <div key={a.id} style={{ padding:"9px 16px", borderBottom:i<stats.atRiskL.length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:10, borderLeft:a.hasF?"3px solid hsl(0 84%52%/0.4)":"3px solid hsl(38 92%44%/0.4)" }}>
                            <Avatar style={{ width:28, height:28, borderRadius:9, flexShrink:0 }}>
                              <AvatarImage src={p?.avatar_url} />
                              <AvatarFallback style={{ fontSize:9, fontWeight:800, borderRadius:9, background:"hsl(0 84%52%/0.10)", color:"hsl(0 84%42%)" }}>{sInit(p)}</AvatarFallback>
                            </Avatar>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p?.last_name} {p?.first_name}</p>
                              <p style={{ fontSize:9, color:"hsl(var(--muted-foreground))" }}>{a.g?.name ?? "—"}</p>
                            </div>
                            <div style={{ textAlign:"right", flexShrink:0 }}>
                              <p style={{ fontSize:13, fontWeight:900, color:a.hasF?"hsl(0 84%42%)":"hsl(38 92%32%)", lineHeight:1 }}>{a.avg>0?a.avg.toFixed(1):"—"}</p>
                              <span style={{ fontSize:9, fontWeight:800, padding:"1px 5px", borderRadius:5, background:a.hasF?"hsl(0 84%52%/0.10)":"hsl(38 92%44%/0.10)", color:a.hasF?"hsl(0 84%42%)":"hsl(38 92%32%)" }}>
                                {a.hasF ? "F" : "D"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* Recent Activity + Quick Actions */}
            {!ovLoading && stats && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Activity */}
                <div className="md:col-span-2 rounded-2xl overflow-hidden" style={{ border:"1px solid hsl(var(--border))" }}>
                  <div className="px-5 py-3 flex items-center gap-2"
                    style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
                    <Activity style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Охирин натиҷаҳои нашршуда</p>
                  </div>
                  <div style={{ background:"hsl(var(--background))" }}>
                    {stats.recent.length === 0
                      ? <p style={{ padding:"20px", fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Маълумот нест</p>
                      : stats.recent.map((r: any, i: number) => {
                        const cs = gs(r.letter_grade ?? null);
                        return (
                          <div key={i} style={{ padding:"9px 16px", borderBottom:i<stats.recent.length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:12 }}>
                            <div style={{ width:8, height:8, borderRadius:"50%", background:cs.color, flexShrink:0 }} />
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.name}</p>
                              <p style={{ fontSize:10, color:"hsl(var(--muted-foreground))" }}>{r.subCode} · {r.final_score?.toFixed(1)??"—"}</p>
                            </div>
                            <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
                              <span style={{ fontSize:11, fontWeight:800, padding:"2px 7px", borderRadius:7, background:cs.bg, color:cs.color }}>{r.letter_grade??"—"}</span>
                              <span style={{ fontSize:9, color:"hsl(var(--muted-foreground))" }}>{r.updated_at?relTime(r.updated_at):""}</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="rounded-2xl p-4 flex flex-col gap-3"
                  style={{ background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                  <p style={{ fontSize:11, fontWeight:800, textTransform:"uppercase", letterSpacing:"0.12em", color:"hsl(var(--muted-foreground))", marginBottom:2 }}>Амалҳои зуд</p>
                  {[
                    { icon:Download,    label:"Excel (гурӯҳ)",    sub: groupId ? `${selGrpName} — ${processed.length} нафар` : "Аввал гурӯҳ интихоб кунед", action:()=>exportCSV(),     dis:!groupId||!processed.length },
                    { icon:BookOpen,    label:"Excel (умумӣ)",    sub: ovData?.results?.length ? `${stats?.kpi?.total ?? "..."} нафар` : "Маълумот нест",     action:()=>exportAllCSV(), dis:!ovData?.results?.length },
                    { icon:Printer,     label:"Чоп кардан",           sub: groupId ? `Матрицаи ${selGrpName}` : "Рейтинг ва умумӣ",   action:()=>printResults(),     dis:!stats && !rd?.matrix?.length },
                    { icon:Target,      label:"Drill-down гурӯҳ",     sub:"Матрица бо тафсил",  action:()=>document.getElementById("frcc-drill")?.scrollIntoView({behavior:"smooth"}), dis:false },
                    { icon:BarChart3,   label:"Рейтинги факултет",    sub:"Ба бахш гузаред",    action:()=>document.getElementById("frcc-faculty")?.scrollIntoView({behavior:"smooth"}), dis:false },
                  ].map(({ icon:Icon, label, sub, action, dis }) => (
                    <button key={label} onClick={action} disabled={dis}
                      className="flex items-center gap-3 w-full text-left rounded-xl px-3 py-2.5 disabled:opacity-40"
                      style={{ border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", cursor:dis?"not-allowed":"pointer" }}
                      onMouseEnter={e=>{ if(!dis) e.currentTarget.style.background="hsl(221 83%53%/0.05)"; }}
                      onMouseLeave={e=>{ e.currentTarget.style.background="hsl(var(--background))"; }}>
                      <div style={{ width:28, height:28, borderRadius:9, background:"hsl(var(--muted)/0.5)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                        <Icon style={{ width:12, height:12, color:"hsl(var(--muted-foreground))" }} />
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>{label}</p>
                        <p style={{ fontSize:9, color:"hsl(var(--muted-foreground))" }}>{sub}</p>
                      </div>
                      <ChevronRight style={{ width:11, height:11, color:"hsl(var(--muted-foreground))", flexShrink:0 }} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Grade legend + formula */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl p-4" style={{ background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <p style={{ fontSize:10, fontWeight:800, textTransform:"uppercase", letterSpacing:"0.12em", color:"hsl(var(--muted-foreground))", marginBottom:10 }}>Системаи баҳогузорӣ</p>
                <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                  {GRADE_LEGEND.map(l => (
                    <div key={l.g} style={{ display:"flex", alignItems:"center", gap:7, padding:"5px 10px", borderRadius:10, background:GRADE_CFG[l.g].bg, border:`1px solid ${GRADE_CFG[l.g].border}` }}>
                      <span style={{ fontSize:14, fontWeight:900, color:GRADE_CFG[l.g].color }}>{l.g}</span>
                      <div>
                        <p style={{ fontSize:10, fontWeight:700, color:GRADE_CFG[l.g].color }}>{l.label}</p>
                        <p style={{ fontSize:9, color:"hsl(var(--muted-foreground))" }}>{l.range}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl p-4" style={{ background:"hsl(221 83%53%/0.05)", border:"1px solid hsl(221 83%53%/0.15)" }}>
                <div style={{ display:"flex", gap:12, alignItems:"flex-start" }}>
                  <div style={{ width:32, height:32, borderRadius:10, background:"hsl(221 83%53%)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                    <TrendingUp style={{ width:14, height:14, color:"white" }} />
                  </div>
                  <div>
                    <p style={{ fontSize:10, fontWeight:800, textTransform:"uppercase", letterSpacing:"0.12em", color:"hsl(221 83%53%)", marginBottom:5 }}>Формулаи ҳисоб</p>
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", marginBottom:3 }}>R1 (30%) + R2 (30%) + Имтиҳон (40%)</p>
                    <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>= Натиҷаи ниҳоии семестр</p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══ GROUP DRILL-DOWN (always visible) ══ */}
        <div id="frcc-drill" className="rounded-2xl overflow-hidden"
          style={{ border:"1px solid hsl(var(--border))" }}>

          {/* Header */}
          <div className="px-5 py-4 flex items-center gap-3 flex-wrap"
            style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ width:32, height:32, borderRadius:10, background:"hsl(221 83%53%)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <Eye style={{ width:14, height:14, color:"white" }} />
              </div>
              <div>
                <p style={{ fontSize:13, fontWeight:800, color:"hsl(var(--foreground))" }}>
                  {groupId ? `Гурӯҳ: ${selGrpName}` : "Матрицаи гурӯҳ (Drill-down)"}
                </p>
                <p style={{ fontSize:10, color:"hsl(var(--muted-foreground))" }}>
                  {groupId ? "Натиҷаҳои ниҳоӣ бо тафсил" : "Гурӯҳро интихоб кунед"}
                </p>
              </div>
            </div>
            <div style={{ flex:1 }} />
            {isSuperAdmin && (
              <Select value={facultyId} onValueChange={v=>{setFacultyId(v);setGroupId("");setSelectedIds(new Set());}}>
                <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ minWidth:140, background:"hsl(var(--background))", border:"1px solid hsl(var(--border))" }}>
                  <SelectValue placeholder="Факултет" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Ҳама факултетҳо</SelectItem>
                  {(faculties as any[]).map((f:any)=>(
                    <SelectItem key={f.id} value={f.id} className="text-xs">{f.name_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={groupId||"none"} onValueChange={v=>{setGroupId(v==="none"?"":v);setSelectedIds(new Set());setTab("all");setSearch("");}}>
              <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ minWidth:160, background:"hsl(var(--background))", border:"1px solid hsl(var(--border))" }}>
                <SelectValue placeholder="Гурӯҳро интихоб кунед" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none" className="text-xs">— гурӯҳ интихоб кунед —</SelectItem>
                {(groups as any[]).map((g:any)=>(
                  <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {groupId && (
              <button onClick={()=>{setGroupId("");setSelectedIds(new Set());}}
                style={{ width:30, height:30, borderRadius:9, display:"flex", alignItems:"center", justifyContent:"center", border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", cursor:"pointer" }}>
                <X style={{ width:12, height:12, color:"hsl(var(--muted-foreground))" }} />
              </button>
            )}
          </div>

          {/* Body */}
          {!groupId ? (
            <div style={{ background:"hsl(var(--background))", padding:"44px 20px", textAlign:"center" }}>
              <div style={{ width:52, height:52, borderRadius:17, background:"hsl(221 83%53%/0.08)", border:"1px solid hsl(221 83%53%/0.15)", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 12px" }}>
                <Award style={{ width:22, height:22, color:"hsl(221 83%53%)" }} />
              </div>
              <p style={{ fontSize:14, fontWeight:700, color:"hsl(var(--foreground))", marginBottom:6 }}>Гурӯҳи мавриди таҳлилро интихоб кунед</p>
              <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", maxWidth:320, margin:"0 auto", lineHeight:1.5 }}>
                Пас аз интихоби гурӯҳ матрицаи пурраи натиҷаҳо нишон дода мешавад
              </p>
            </div>
          ) : matLoading ? (
            <div style={{ background:"hsl(var(--background))", padding:"20px" }}>
              {Array.from({length:6}).map((_,i)=>(
                <div key={i} className="rounded-xl animate-pulse mb-2" style={{ height:44, background:"hsl(var(--muted)/0.4)" }} />
              ))}
            </div>
          ) : (
            <div style={{ background:"hsl(var(--background))" }}>
              {/* Toolbar */}
              <div className="px-4 py-2.5 flex items-center gap-3 flex-wrap"
                style={{ borderBottom:"1px solid hsl(var(--border)/0.5)", background:"hsl(var(--card)/0.4)" }}>
                <div style={{ position:"relative", flex:1, minWidth:140 }}>
                  <Search style={{ position:"absolute", left:9, top:"50%", transform:"translateY(-50%)", width:11, height:11, color:"hsl(var(--muted-foreground))" }} />
                  <input type="text" value={search} onChange={e=>setSearch(e.target.value)}
                    placeholder="Ҷустуҷӯ..."
                    style={{ width:"100%", height:30, paddingLeft:27, paddingRight:8, borderRadius:9, fontSize:11, border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", color:"hsl(var(--foreground))", outline:"none" }} />
                </div>
                <Select value={filterGrade} onValueChange={setFilterGrade}>
                  <SelectTrigger className="h-[30px] rounded-lg text-[11px]" style={{ minWidth:110, background:"hsl(var(--background))", border:"1px solid hsl(var(--border))" }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">Ҳама баҳоҳо</SelectItem>
                    {GRADE_KEYS.map(k=><SelectItem key={k} value={k} className="text-xs">{GRADE_LEGEND.find(l=>l.g===k)?.label} ({k})</SelectItem>)}
                  </SelectContent>
                </Select>
                {selectedIds.size > 0 && <>
                  <span style={{ fontSize:11, fontWeight:700, color:"hsl(221 83%53%)" }}>{selectedIds.size} танлаб</span>
                  <button onClick={()=>exportCSV(processed.filter((m:any)=>selectedIds.has(m.student.id)))}
                    className="flex items-center gap-1 h-[26px] px-2 rounded-lg text-[10px] font-bold"
                    style={{ border:"1px solid hsl(var(--border))", background:"hsl(var(--card))", color:"hsl(var(--foreground))" }}>
                    <Download style={{ width:10, height:10 }} />Excel
                  </button>
                  <button onClick={()=>setSelectedIds(new Set())}><X style={{ width:12, height:12, color:"hsl(var(--muted-foreground))" }} /></button>
                </>}
                <span style={{ fontSize:10, fontWeight:700, color:"hsl(var(--muted-foreground))", flexShrink:0 }}>{processed.length}/{rd?.matrix?.length??0}</span>
              </div>

              {/* Tabs */}
              <div style={{ display:"flex", gap:1, padding:"0 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--card)/0.3)" }}>
                {matTabs.map(tb=>(
                  <button key={tb.key} onClick={()=>{setTab(tb.key);setSelectedIds(new Set());}}
                    style={{ padding:"7px 10px 9px", fontSize:11, fontWeight:700, cursor:"pointer", color:tab===tb.key?(tb.col??"hsl(221 83%53%)"):"hsl(var(--muted-foreground))", borderBottom:tab===tb.key?`2px solid ${tb.col??"hsl(221 83%53%)"}`:"2px solid transparent", background:"none", marginBottom:-1, display:"flex", alignItems:"center", gap:4 }}>
                    {tb.label}
                    <span style={{ fontSize:9, fontWeight:900, padding:"1px 4px", borderRadius:5, background:tab===tb.key?`${tb.col??"hsl(221 83%53%)"}18`:"hsl(var(--muted)/0.5)", color:tab===tb.key?(tb.col??"hsl(221 83%53%)"):"hsl(var(--muted-foreground))" }}>{tb.count}</span>
                  </button>
                ))}
              </div>

              {/* Matrix table */}
              {processed.length === 0 ? (
                <div style={{ padding:"40px 20px", textAlign:"center" }}>
                  <BookOpen style={{ width:28, height:28, color:"hsl(var(--muted-foreground)/0.3)", margin:"0 auto 8px" }} />
                  <p style={{ fontSize:13, fontWeight:600, color:"hsl(var(--muted-foreground))" }}>{search?"Ёфт нашуд":"Натиҷа нест"}</p>
                </div>
              ) : (
                <div className="overflow-auto" style={{ maxHeight:"55vh" }}>
                  <table style={{ borderCollapse:"collapse", width:"100%", minWidth:560 }}>
                    <thead>
                      <tr style={{ background:"hsl(var(--card))", borderBottom:"2px solid hsl(var(--border))", position:"sticky", top:0, zIndex:15 }}>
                        <th style={{ padding:"9px 0 9px 14px", width:36 }}>
                          <Checkbox checked={allSel} onCheckedChange={v=>{
                            if(v) setSelectedIds(new Set(processed.map((m:any)=>m.student.id)));
                            else setSelectedIds(new Set());
                          }} />
                        </th>
                        <th style={{ position:"sticky", left:0, zIndex:20, background:"hsl(var(--card))", padding:"9px 14px", textAlign:"left", minWidth:210, fontSize:9, fontWeight:800, textTransform:"uppercase", letterSpacing:"0.1em", color:"hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                        {(rd?.subjects as any[])?.map((sub:any)=>(
                          <th key={sub.id} style={{ padding:"9px 10px", textAlign:"center", minWidth:86, fontSize:8, fontWeight:800, color:"hsl(var(--muted-foreground))" }}>
                            <p style={{ fontFamily:"monospace", fontSize:10, fontWeight:900, color:"hsl(var(--foreground))", whiteSpace:"nowrap" }}>{sub.code}</p>
                            <p style={{ fontSize:7, opacity:0.55, maxWidth:78, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{sub.name_tg}</p>
                          </th>
                        ))}
                        <th style={{ padding:"9px 12px", textAlign:"center", minWidth:76, fontSize:9, fontWeight:800, textTransform:"uppercase", color:"hsl(221 83%53%)" }}>Миёна</th>
                        <th style={{ padding:"9px 10px", textAlign:"center", minWidth:48, fontSize:9, fontWeight:800, color:"hsl(var(--muted-foreground))" }}>Амал</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(processed as any[]).map((m: any, idx: number) => {
                        const p    = m.student.profile as any;
                        const avgG = scoreGrade(m.final_avg);
                        const as2  = gs(avgG);
                        const isSel = selectedIds.has(m.student.id);
                        return (
                          <tr key={m.student.id} style={{
                            background: isSel?"hsl(221 83%53%/0.05)":m.has_f?"hsl(0 84%52%/0.03)":idx%2===0?"hsl(var(--background))":"hsl(var(--card)/0.4)",
                            borderBottom:"1px solid hsl(var(--border)/0.35)",
                            borderLeft:m.has_f?"3px solid hsl(0 84%52%/0.4)":isSel?"3px solid hsl(221 83%53%/0.4)":"3px solid transparent",
                          }}>
                            <td style={{ padding:"7px 0 7px 14px" }}>
                              <Checkbox checked={isSel} onCheckedChange={v=>setSelectedIds(prev=>{const s=new Set(prev);v?s.add(m.student.id):s.delete(m.student.id);return s;})} />
                            </td>
                            <td style={{ position:"sticky", left:0, zIndex:10, background:"inherit", padding:"7px 14px" }}>
                              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                                <Avatar style={{ width:28, height:28, borderRadius:9, flexShrink:0 }}>
                                  <AvatarImage src={p?.avatar_url} />
                                  <AvatarFallback style={{ fontSize:9, fontWeight:800, borderRadius:9, background:m.has_f?"hsl(0 84%52%/0.12)":"hsl(221 83%53%/0.10)", color:m.has_f?"hsl(0 84%42%)":"hsl(221 83%53%)" }}>{sInit(p)}</AvatarFallback>
                                </Avatar>
                                <div>
                                  <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", whiteSpace:"nowrap" }}>{p?.last_name} {p?.first_name}</p>
                                  <p style={{ fontSize:9, fontFamily:"monospace", color:"hsl(var(--muted-foreground))" }}>{m.student.student_id_number}</p>
                                </div>
                              </div>
                            </td>
                            {(rd?.subjects as any[])?.map((sub:any)=>{
                              const res = m.results[sub.id];
                              const cs  = gs(res?.letter_grade??null);
                              return (
                                <td key={sub.id} style={{ padding:"7px 10px", textAlign:"center", borderLeft:"1px solid hsl(var(--border)/0.2)" }}>
                                  {res ? (
                                    <div>
                                      <p style={{ fontSize:13, fontWeight:900, color:cs.color, lineHeight:1 }}>{res.final_score?.toFixed(1)??"—"}</p>
                                      <span style={{ fontSize:8, fontWeight:800, padding:"1px 4px", borderRadius:4, background:cs.bg, color:cs.color, display:"inline-block", marginTop:2 }}>{res.letter_grade??"—"}</span>
                                    </div>
                                  ) : <span style={{ color:"hsl(var(--border))", fontSize:13 }}>—</span>}
                                </td>
                              );
                            })}
                            <td style={{ padding:"7px 12px", textAlign:"center", borderLeft:"1px solid hsl(221 83%53%/0.12)" }}>
                              {m.final_avg>0 ? (
                                <div>
                                  <p style={{ fontSize:14, fontWeight:900, color:as2.color, lineHeight:1 }}>{m.final_avg.toFixed(1)}</p>
                                  <span style={{ fontSize:8, fontWeight:800, padding:"1px 5px", borderRadius:4, background:as2.bg, color:as2.color, display:"inline-block", marginTop:2 }}>{avgG}</span>
                                </div>
                              ) : <span style={{ color:"hsl(var(--border))", fontSize:13 }}>—</span>}
                            </td>
                            <td style={{ padding:"7px 10px", textAlign:"center" }}>
                              <button onClick={()=>setDetailStudent(m)}
                                style={{ width:26, height:26, borderRadius:7, display:"flex", alignItems:"center", justifyContent:"center", color:"hsl(221 83%53%)", background:"transparent", cursor:"pointer", margin:"0 auto" }}
                                onMouseEnter={e=>(e.currentTarget.style.background="hsl(221 83%53%/0.12)")}
                                onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
                                <Eye style={{ width:12, height:12 }} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── Detail dialog ─── */}
      <Dialog open={!!detailStudent} onOpenChange={()=>setDetailStudent(null)}>
        <DialogContent className="[&>button]:hidden sm:max-w-[520px] p-0 overflow-hidden" style={{ borderRadius:20 }}>
          {detailStudent && (() => {
            const p    = detailStudent.student.profile as any;
            const avgG = scoreGrade(detailStudent.final_avg);
            const as2  = gs(avgG);
            return (<>
              <DialogHeader className="px-6 pt-5 pb-4" style={{ borderBottom:"1px solid hsl(var(--border))" }}>
                <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                  <Avatar style={{ width:40, height:40, borderRadius:13, flexShrink:0 }}>
                    <AvatarImage src={p?.avatar_url} />
                    <AvatarFallback style={{ fontSize:13, fontWeight:800, borderRadius:13, background:as2.bg, color:as2.color }}>{sInit(p)}</AvatarFallback>
                  </Avatar>
                  <div style={{ flex:1 }}>
                    <DialogTitle style={{ fontSize:15, fontWeight:800, color:"hsl(var(--foreground))" }}>{p?.last_name} {p?.first_name}</DialogTitle>
                    <p style={{ fontSize:10, fontFamily:"monospace", color:"hsl(var(--muted-foreground))", marginTop:2 }}>{detailStudent.student.student_id_number}</p>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <p style={{ fontSize:22, fontWeight:900, color:as2.color, lineHeight:1 }}>{detailStudent.final_avg.toFixed(1)}</p>
                    <span style={{ fontSize:10, fontWeight:800, padding:"2px 8px", borderRadius:7, background:as2.bg, color:as2.color }}>{avgG}</span>
                  </div>
                </div>
              </DialogHeader>
              <div style={{ maxHeight:380, overflowY:"auto", background:"hsl(var(--background))" }}>
                {(rd?.subjects as any[])?.map((sub:any,idx:number)=>{
                  const res = detailStudent.results[sub.id];
                  const cs  = gs(res?.letter_grade??null);
                  return (
                    <div key={sub.id} style={{ padding:"11px 20px", borderBottom:idx<(rd?.subjects as any[]).length-1?"1px solid hsl(var(--border)/0.4)":"none", display:"flex", alignItems:"center", gap:10 }}>
                      <div style={{ width:28, height:28, borderRadius:9, background:res?cs.bg:"hsl(var(--muted)/0.4)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                        <BookOpen style={{ width:11, height:11, color:res?cs.color:"hsl(var(--muted-foreground))" }} />
                      </div>
                      <div style={{ flex:1 }}>
                        <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>{sub.name_tg}</p>
                        <p style={{ fontSize:9, fontFamily:"monospace", color:"hsl(var(--muted-foreground))" }}>{sub.code}</p>
                        {res && (res.r1_score!=null||res.r2_score!=null||res.exam_score!=null) && (
                          <div style={{ display:"flex", gap:10, marginTop:3 }}>
                            {res.r1_score!=null && <span style={{ fontSize:9, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>R1: <b style={{ color:"hsl(var(--foreground))" }}>{res.r1_score}</b></span>}
                            {res.r2_score!=null && <span style={{ fontSize:9, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>R2: <b style={{ color:"hsl(var(--foreground))" }}>{res.r2_score}</b></span>}
                            {res.exam_score!=null && <span style={{ fontSize:9, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>Имт: <b style={{ color:"hsl(var(--foreground))" }}>{res.exam_score}</b></span>}
                          </div>
                        )}
                      </div>
                      {res
                        ? <div style={{ textAlign:"right", flexShrink:0 }}>
                            <p style={{ fontSize:16, fontWeight:900, color:cs.color, lineHeight:1 }}>{res.final_score?.toFixed(1)??"—"}</p>
                            <span style={{ fontSize:9, fontWeight:800, padding:"2px 6px", borderRadius:5, background:cs.bg, color:cs.color }}>{res.letter_grade??"—"}</span>
                          </div>
                        : <span style={{ fontSize:12, color:"hsl(var(--border))" }}>—</span>}
                    </div>
                  );
                })}
              </div>
              <div style={{ padding:"11px 20px", borderTop:"1px solid hsl(var(--border))", background:"hsl(var(--card))", display:"flex", justifyContent:"flex-end", gap:8 }}>
                <button onClick={()=>exportCSV([detailStudent])}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold"
                  style={{ border:"1px solid hsl(var(--border))", background:"hsl(var(--card))", color:"hsl(var(--foreground))" }}>
                  <Download style={{ width:12, height:12 }} />Excel
                </button>
                <button onClick={()=>setDetailStudent(null)}
                  className="h-8 px-4 rounded-xl text-[12px] font-bold"
                  style={{ background:"hsl(221 83%53%)", color:"white" }}>
                  Ёпиш
                </button>
              </div>
            </>);
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Helpers ── */
function RKpi({ icon: Icon, label, value, color, bg }: { icon: any; label: string; value: any; color: string; bg: string }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:16, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
      <div style={{ width:32, height:32, borderRadius:10, background:bg, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <Icon style={{ width:14, height:14, color }} />
      </div>
      <div>
        <p style={{ fontSize:18, fontWeight:900, color, lineHeight:1 }}>{value}</p>
        <p style={{ fontSize:9.5, fontWeight:600, color:"hsl(var(--muted-foreground))", marginTop:1 }}>{label}</p>
      </div>
    </div>
  );
}
function HChip({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"2px 8px", borderRadius:8, background:bg, fontSize:11, fontWeight:700, color }}>
      {value} {label}
    </span>
  );
}
