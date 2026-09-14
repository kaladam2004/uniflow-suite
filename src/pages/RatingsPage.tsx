/**
 * RatingsPage
 * – Teacher path  → Score entry workspace (R1/R2 per group·subject)
 * – Admin path    → Academic Performance Center (university-wide analytics)
 */
import { useEffect, useMemo, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Lock, Save, Unlock, Download, Users, CheckCircle2, AlertCircle,
  TrendingUp, TrendingDown, BarChart3, Search, ChevronDown, ChevronUp,
  Percent, Star, AlertTriangle, Building2, GraduationCap, Zap,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";
import { useTranslation } from "react-i18next";

/* ─── Types ─── */
interface Group    { id: string; name: string; faculty_id: string; }
interface Subject  { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Faculty  { id: string; name_tg: string; }
interface Rating   { id: string; student_id: string; group_id: string; subject_id: string; kind: "R1" | "R2"; score: number; is_locked: boolean; }

/* ─── Grade band helpers ─── */
const BANDS = [
  { key: "A", min: 90, color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.12)", label: "Аъло" },
  { key: "B", min: 76, color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.12)", label: "Хуб" },
  { key: "C", min: 70, color: "hsl(262 83% 46%)", bg: "hsl(262 83% 58% / 0.12)", label: "Қонеъ" },
  { key: "D", min: 50, color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.12)",  label: "Заиф" },
  { key: "F", min: 0,  color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.12)",   label: "Норасо" },
] as const;

function band(score: number | null | undefined) {
  if (score === null || score === undefined || score === -1) return null;
  for (const b of BANDS) { if (score >= b.min) return b; }
  return BANDS[4];
}

function sInit(fn?: string | null, ln?: string | null) {
  return `${(ln?.[0] ?? "").toUpperCase()}${(fn?.[0] ?? "").toUpperCase()}`;
}

/* ══════════════════════════════════════════════════════════════════════ */
export default function RatingsPage() {
  const { activeRole } = useAuth();
  // Was hasAnyRole(["teacher"]) && !hasAnyRole([admin roles]) — checked every
  // role the account has EVER been granted, so a teacher who also happens to
  // hold e.g. head_of_department fell through to the university-wide Academic
  // Performance Center (all faculties/groups/subjects) even while navigating
  // under /teacher/ratings. What actually determines which workspace belongs
  // here is which role they're currently acting as, not the full set they hold.
  if (activeRole === "teacher") return <TeacherScoreEntry />;
  return <AcademicPerformanceCenter />;
}

/* ══════════════════════════════════════════════════════════════════════
   ADMIN VIEW — Academic Performance Center
   ══════════════════════════════════════════════════════════════════════ */
function AcademicPerformanceCenter() {
  const labels = useEnumLabels();
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const canLock = hasAnyRole(["super_admin","dean","vice_dean","head_of_department"]);

  const [semId, setSemId] = useState("");
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillGroup, setDrillGroup] = useState("");
  const [drillSubject, setDrillSubject] = useState("");
  const [drillKind, setDrillKind] = useState<"R1" | "R2">("R1");

  /* ── Semesters ── */
  const { data: semesters = [] } = useQuery({
    queryKey: ["apc-sems"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false });
      return (data ?? []) as Semester[];
    },
  });
  useEffect(() => {
    if ((semesters as Semester[]).length && !semId) {
      const cur = (semesters as Semester[]).find(s => s.is_current) ?? (semesters as Semester[])[0];
      if (cur) setSemId(cur.id);
    }
  }, [semesters]);

  /* ── Reference data ── */
  const { data: faculties = [] } = useQuery({
    queryKey: ["apc-fac"],
    queryFn: async () => { const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"); return (data ?? []) as Faculty[]; },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["apc-grp"],
    queryFn: async () => { const { data } = await supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).order("name"); return (data ?? []) as Group[]; },
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["apc-sub"],
    queryFn: async () => { const { data } = await supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"); return (data ?? []) as Subject[]; },
  });

  /* ── All ratings for semester ── */
  const { data: ratings = [], isLoading: ratLoading } = useQuery({
    queryKey: ["apc-rat", semId],
    enabled: !!semId,
    queryFn: async () => {
      const { data } = await supabase.from("ratings").select("id, student_id, group_id, subject_id, kind, score, is_locked").eq("semester_id", semId).limit(2000);
      return (data ?? []) as Rating[];
    },
  });

  /* ── Students for naming top/at-risk ── */
  const studentIds = useMemo(() => Array.from(new Set((ratings as Rating[]).map(r => r.student_id))), [ratings]);
  const { data: students = [] } = useQuery({
    queryKey: ["apc-studs", studentIds.slice(0,5).join(","), studentIds.length],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number, group_id").in("id", studentIds);
      const userIds = (studs ?? []).map((s: any) => s.user_id);
      if (!userIds.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      return (studs ?? []).map((s: any) => {
        const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
        return { id: s.id, student_id_number: s.student_id_number, group_id: s.group_id, first_name: p?.first_name, last_name: p?.last_name };
      });
    },
  });

  /* ── Analytics computation ── */
  const analytics = useMemo(() => {
    const r = ratings as Rating[];
    const g = groups as Group[];
    const f = faculties as Faculty[];

    if (!r.length) return null;

    /* per-student avg */
    const byStudent: Record<string, number[]> = {};
    r.forEach(rt => {
      if (rt.score >= 0) {
        if (!byStudent[rt.student_id]) byStudent[rt.student_id] = [];
        byStudent[rt.student_id].push(rt.score);
      }
    });
    const studentAvgs: Record<string, number> = {};
    Object.entries(byStudent).forEach(([sid, scores]) => {
      studentAvgs[sid] = scores.reduce((a, b) => a + b, 0) / scores.length;
    });

    /* university GPA */
    const allAvgs = Object.values(studentAvgs);
    const uniGpa = allAvgs.length ? allAvgs.reduce((a, b) => a + b, 0) / allAvgs.length : 0;

    /* grade distribution */
    const dist = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    allAvgs.forEach(avg => {
      const b = band(avg);
      if (b) (dist as any)[b.key]++;
    });

    /* per-group avg */
    const byGroup: Record<string, number[]> = {};
    r.forEach(rt => {
      if (rt.score >= 0) {
        if (!byGroup[rt.group_id]) byGroup[rt.group_id] = [];
        byGroup[rt.group_id].push(rt.score);
      }
    });
    const groupRankings = Object.entries(byGroup)
      .map(([gid, scores]) => {
        const grp = g.find(x => x.id === gid);
        const fac = f.find(x => x.id === grp?.faculty_id);
        return { id: gid, name: grp?.name ?? "—", facultyName: fac?.name_tg ?? "—", avg: scores.reduce((a, b) => a + b, 0) / scores.length, count: scores.length };
      })
      .sort((a, b) => b.avg - a.avg);

    /* per-faculty avg */
    const byFaculty: Record<string, number[]> = {};
    r.forEach(rt => {
      if (rt.score >= 0) {
        const grp = g.find(x => x.id === rt.group_id);
        const facId = grp?.faculty_id;
        if (facId) {
          if (!byFaculty[facId]) byFaculty[facId] = [];
          byFaculty[facId].push(rt.score);
        }
      }
    });
    const facultyRankings = Object.entries(byFaculty)
      .map(([fid, scores]) => {
        const fac = f.find(x => x.id === fid);
        return { id: fid, name: fac?.name_tg ?? "—", avg: scores.reduce((a, b) => a + b, 0) / scores.length, count: scores.length };
      })
      .sort((a, b) => b.avg - a.avg);

    /* top performers */
    const topPerformers = (students as any[])
      .filter((s: any) => studentAvgs[s.id] !== undefined)
      .map((s: any) => ({ ...s, avg: studentAvgs[s.id], groupName: g.find(x => x.id === s.group_id)?.name ?? "—" }))
      .sort((a: any, b: any) => b.avg - a.avg)
      .slice(0, 8);

    /* at-risk */
    const atRisk = (students as any[])
      .filter((s: any) => studentAvgs[s.id] !== undefined && studentAvgs[s.id] < 60)
      .map((s: any) => ({ ...s, avg: studentAvgs[s.id], groupName: g.find(x => x.id === s.group_id)?.name ?? "—" }))
      .sort((a: any, b: any) => a.avg - b.avg)
      .slice(0, 8);

    /* fill rate */
    const r1Count = r.filter(x => x.kind === "R1").length;
    const r2Count = r.filter(x => x.kind === "R2").length;
    const totalStudents = allAvgs.length;

    /* AI Insight */
    const bestFac = facultyRankings[0];
    const worstFac = facultyRankings[facultyRankings.length - 1];
    const insight = totalStudents > 0
      ? `Донишгоҳ миёнаи ${uniGpa.toFixed(1)} дорад · ${atRisk.length} донишҷӯ дар хатар (баҳо <60) · R1: ${r1Count} сабт · Беҳтарин: ${bestFac?.name ?? "—"} (${bestFac?.avg.toFixed(1) ?? "—"})`
      : "Маълумот барои ин семестр ҳанӯз ворид нашудааст.";

    return { uniGpa, dist, totalStudents, r1Count, r2Count, groupRankings, facultyRankings, topPerformers, atRisk, insight };
  }, [ratings, groups, faculties, students]);

  const qc = useQueryClient();

  /* ── Drill-down students ── */
  const { data: drillStudents = [] } = useQuery({
    queryKey: ["apc-drill-studs", drillGroup],
    enabled: !!drillGroup && drillOpen,
    queryFn: async () => {
      const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number").eq("group_id", drillGroup).is("deleted_at", null);
      const ids = (studs ?? []).map((s: any) => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      return (studs ?? []).map((s: any) => {
        const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
        return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name };
      }).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  /* ── Drill-down ratings: direct DB query (не фильтр аз analytics) ── */
  const { data: drillRatings = [], refetch: refetchDrill } = useQuery({
    queryKey: ["apc-drill-rat", drillGroup, drillSubject, semId, drillKind],
    enabled: !!drillGroup && !!drillSubject && !!semId && drillOpen,
    queryFn: async () => {
      let q = supabase.from("ratings").select("id, student_id, score, kind, is_locked").eq("subject_id", drillSubject).eq("semester_id", semId).eq("kind", drillKind);
      /* group_id мавҷуд бошад — filter, набошад — student_id воситасида */
      q = q.eq("group_id", drillGroup);
      const { data, error } = await q;
      if (error) {
        /* агар group_id column нест, бе он кӯшиш кун */
        const { data: d2 } = await supabase.from("ratings").select("id, student_id, score, kind, is_locked").eq("subject_id", drillSubject).eq("semester_id", semId).eq("kind", drillKind);
        return (d2 ?? []) as Rating[];
      }
      return (data ?? []) as Rating[];
    },
  });

  const drillByStudent = useMemo(() => {
    const m: Record<string, Rating> = {};
    (drillRatings as Rating[]).forEach(r => { m[r.student_id] = r; });
    return m;
  }, [drillRatings]);
  const drillLocked = (drillRatings as Rating[]).some(r => r.is_locked);

  const toggleDrillLock = async () => {
    if (!canLock || !drillGroup || !drillSubject) return;
    const lock = !drillLocked;
    const { error } = await supabase.from("ratings").update({ is_locked: lock, locked_at: lock ? new Date().toISOString() : null, locked_by: lock ? user?.id : null }).eq("subject_id", drillSubject).eq("semester_id", semId).eq("kind", drillKind).eq("group_id", drillGroup);
    if (error) return toast.error(error.message);
    await logAudit({ action: lock ? "ratings.locked" : "ratings.unlocked", resource_type: "ratings", details: { group_id: drillGroup, subject_id: drillSubject, semester_id: semId, kind: drillKind }, user_id: user?.id });
    toast.success(lock ? "Қулф шуд" : "Кушода шуд");
    void refetchDrill();
  };

  const maxFacAvg = analytics?.facultyRankings[0]?.avg ?? 100;
  const maxGrpAvg = analytics?.groupRankings[0]?.avg ?? 100;
  const distTotal = analytics ? Object.values(analytics.dist).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>

      {/* ── Header ── */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4 flex-wrap"
        style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            Назорати сифати таълим
          </p>
          <h1 className="text-[22px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>
            Academic Performance Center
          </h1>
        </div>
        {/* Semester selector */}
        <div style={{ minWidth: 180 }}>
          <Select value={semId} onValueChange={setSemId}>
            <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(semesters as Semester[]).map(s => (
                <SelectItem key={s.id} value={s.id} className="text-xs">
                  {labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex-1 px-4 md:px-7 py-5 space-y-5 overflow-y-auto">

        {/* No semester */}
        {!semId ? (
          <EmptyState icon={BarChart3} text="Семестрро интихоб кунед" sub="Маълумот пас аз интихоби семестр нишон дода мешавад" />
        ) : ratLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl animate-pulse" style={{ height: 80, background: "hsl(var(--muted)/0.4)" }} />
            ))}
          </div>
        ) : !analytics ? (
          <EmptyState icon={BarChart3} text="Баҳо ҳанӯз ворид нашудааст" sub="Баъди ворид кардани рейтингҳо таҳлил нишон дода мешавад" />
        ) : (
          <>
            {/* AI Insight banner */}
            <div className="rounded-2xl px-5 py-3.5 flex items-center gap-3"
              style={{
                background: "linear-gradient(135deg, hsl(221 83% 53% / 0.08) 0%, hsl(262 83% 58% / 0.06) 100%)",
                border: "1px solid hsl(221 83% 53% / 0.2)",
              }}>
              <div style={{ width: 30, height: 30, borderRadius: 10, background: "hsl(221 83% 53%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Zap style={{ width: 14, height: 14, color: "white" }} />
              </div>
              <p className="text-[12.5px] font-semibold leading-snug" style={{ color: "hsl(var(--foreground))" }}>
                {analytics.insight}
              </p>
            </div>

            {/* KPI strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <ApcKpi icon={TrendingUp}    label="Миёнаи донишгоҳ"  value={analytics.uniGpa.toFixed(1)} color="hsl(221 83% 53%)" bg="hsl(221 83% 53% / 0.08)" />
              <ApcKpi icon={Users}          label="Донишҷӯёни баҳодиҳишуда" value={analytics.totalStudents} color="hsl(262 83% 46%)" bg="hsl(262 83% 58% / 0.08)" />
              <ApcKpi icon={AlertTriangle}  label="Дар хатар (<60)" value={analytics.atRisk.length}
                color={analytics.atRisk.length > 0 ? "hsl(0 84% 42%)" : "hsl(142 71% 34%)"}
                bg={analytics.atRisk.length > 0 ? "hsl(0 84% 52% / 0.08)" : "hsl(142 71% 45% / 0.08)"} />
              <ApcKpi icon={CheckCircle2}   label="R1 сабтшуда"     value={analytics.r1Count}             color="hsl(142 71% 34%)" bg="hsl(142 71% 45% / 0.08)" />
            </div>

            {/* Grade Distribution */}
            <div className="rounded-2xl px-5 py-4"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[10.5px] font-bold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
                Тақсимоти баҳоҳо · {analytics.totalStudents} донишҷӯ
              </p>
              {/* Stacked bar */}
              <div className="flex rounded-xl overflow-hidden mb-3" style={{ height: 28 }}>
                {BANDS.map(b => {
                  const cnt = (analytics.dist as any)[b.key] as number;
                  const pct = distTotal > 0 ? (cnt / distTotal) * 100 : 0;
                  return pct > 0 ? (
                    <div key={b.key} title={`${b.label}: ${cnt}`}
                      style={{ width: `${pct}%`, background: b.color, display: "flex", alignItems: "center", justifyContent: "center", transition: "width 0.5s ease" }}>
                      {pct > 6 && <span style={{ fontSize: 9, fontWeight: 900, color: "white" }}>{b.key}</span>}
                    </div>
                  ) : null;
                })}
                {distTotal === 0 && <div style={{ flex: 1, background: "hsl(var(--muted))" }} />}
              </div>
              {/* Legend */}
              <div className="flex items-center gap-5 flex-wrap">
                {BANDS.map(b => {
                  const cnt = (analytics.dist as any)[b.key] as number;
                  const pct = distTotal > 0 ? ((cnt / distTotal) * 100).toFixed(0) : "0";
                  return (
                    <div key={b.key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 3, background: b.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, fontWeight: 800, color: b.color }}>{b.key}</span>
                      <span style={{ fontSize: 11, color: "hsl(var(--foreground))" }}>{cnt}</span>
                      <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Faculty Ranking + At-Risk */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Faculty Ranking */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 py-3 flex items-center gap-2"
                  style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <Building2 style={{ width: 14, height: 14, color: "hsl(262 83% 46%)" }} />
                  <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рейтинги факултетҳо</p>
                </div>
                <div style={{ background: "hsl(var(--background))" }}>
                  {analytics.facultyRankings.length === 0 ? (
                    <p className="px-5 py-4 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
                  ) : analytics.facultyRankings.map((fac, idx) => {
                    const barPct = (fac.avg / maxFacAvg) * 100;
                    const b = band(fac.avg);
                    return (
                      <div key={fac.id} className="px-5 py-3 flex items-center gap-3"
                        style={{ borderBottom: idx < analytics.facultyRankings.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                        <span style={{ width: 20, fontSize: 11, fontWeight: 900, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>
                          {idx + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {fac.name}
                          </p>
                          <div style={{ marginTop: 4, height: 4, borderRadius: 2, background: "hsl(var(--muted))", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${barPct}%`, background: b?.color ?? "hsl(221 83% 53%)", borderRadius: 2, transition: "width 0.6s ease" }} />
                          </div>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 900, color: b?.color ?? "hsl(var(--foreground))", flexShrink: 0 }}>
                          {fac.avg.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* At-Risk Students */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(0 84% 52% / 0.3)" }}>
                <div className="px-5 py-3 flex items-center gap-2"
                  style={{ background: "hsl(0 84% 52% / 0.06)", borderBottom: "1px solid hsl(0 84% 52% / 0.2)" }}>
                  <AlertTriangle style={{ width: 14, height: 14, color: "hsl(0 84% 42%)" }} />
                  <p className="text-[12px] font-bold" style={{ color: "hsl(0 84% 42%)" }}>
                    Донишҷӯёни дар хатар · {analytics.atRisk.length}
                  </p>
                </div>
                <div style={{ background: "hsl(var(--background))" }}>
                  {analytics.atRisk.length === 0 ? (
                    <div className="px-5 py-6 flex items-center gap-3">
                      <CheckCircle2 style={{ width: 20, height: 20, color: "hsl(142 71% 45%)" }} />
                      <p style={{ fontSize: 12, fontWeight: 600, color: "hsl(142 71% 34%)" }}>Ҳама донишҷӯён хатар надоранд</p>
                    </div>
                  ) : analytics.atRisk.map((s: any, idx) => (
                    <div key={s.id} className="px-5 py-2.5 flex items-center gap-3"
                      style={{ borderBottom: idx < analytics.atRisk.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                      <Avatar style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0 }}>
                        <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 8, background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 42%)" }}>
                          {sInit(s.first_name, s.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {s.last_name} {s.first_name}
                        </p>
                        <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{s.groupName}</p>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 900, color: "hsl(0 84% 42%)", flexShrink: 0 }}>
                        {s.avg.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Top Performers + Group Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Top Performers */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 py-3 flex items-center gap-2"
                  style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <Star style={{ width: 14, height: 14, color: "hsl(38 92% 44%)" }} />
                  <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Топ-донишҷӯён</p>
                </div>
                <div style={{ background: "hsl(var(--background))" }}>
                  {analytics.topPerformers.length === 0 ? (
                    <p className="px-5 py-4 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
                  ) : analytics.topPerformers.map((s: any, idx) => {
                    const b = band(s.avg);
                    return (
                      <div key={s.id} className="px-5 py-2.5 flex items-center gap-3"
                        style={{ borderBottom: idx < analytics.topPerformers.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                        <span style={{ width: 20, fontSize: idx < 3 ? 13 : 11, fontWeight: 900, color: idx === 0 ? "hsl(38 92% 32%)" : idx === 1 ? "hsl(var(--muted-foreground))" : "hsl(var(--muted-foreground))", flexShrink: 0, textAlign: "center" }}>
                          {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1}
                        </span>
                        <Avatar style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0 }}>
                          <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 8, background: b?.bg ?? "hsl(var(--muted))", color: b?.color ?? "hsl(var(--foreground))" }}>
                            {sInit(s.first_name, s.last_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {s.last_name} {s.first_name}
                          </p>
                          <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{s.groupName}</p>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 900, color: b?.color ?? "hsl(var(--foreground))", flexShrink: 0 }}>
                          {s.avg.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Group Comparison */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 py-3 flex items-center gap-2"
                  style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <GraduationCap style={{ width: 14, height: 14, color: "hsl(221 83% 53%)" }} />
                  <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    Муқоисаи гурӯҳҳо · {analytics.groupRankings.length}
                  </p>
                </div>
                <div style={{ background: "hsl(var(--background))", maxHeight: 320, overflowY: "auto" }}>
                  {analytics.groupRankings.map((grp, idx) => {
                    const barPct = (grp.avg / maxGrpAvg) * 100;
                    const b = band(grp.avg);
                    return (
                      <div key={grp.id} className="px-5 py-2.5 flex items-center gap-3"
                        style={{ borderBottom: idx < analytics.groupRankings.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                        <span style={{ width: 20, fontSize: 10, fontWeight: 800, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>
                          {idx + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                            <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{grp.name}</p>
                            <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{grp.facultyName}</span>
                          </div>
                          <div style={{ height: 4, borderRadius: 2, background: "hsl(var(--muted))", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${barPct}%`, background: b?.color ?? "hsl(221 83% 53%)", borderRadius: 2, transition: "width 0.5s ease" }} />
                          </div>
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 800, color: b?.color ?? "hsl(var(--foreground))", flexShrink: 0, minWidth: 36, textAlign: "right" }}>
                          {grp.avg.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ── Drill-down section (admin lock control) ── */}
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <button
                className="w-full px-5 py-3.5 flex items-center justify-between"
                style={{ background: "hsl(var(--card))" }}
                onClick={() => setDrillOpen(v => !v)}>
                <div className="flex items-center gap-2">
                  <Lock style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                  <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    Хусусӣ нигарӣ — Қулф / кушодани рейтинг
                  </p>
                </div>
                {drillOpen
                  ? <ChevronUp style={{ width: 15, height: 15, color: "hsl(var(--muted-foreground))" }} />
                  : <ChevronDown style={{ width: 15, height: 15, color: "hsl(var(--muted-foreground))" }} />}
              </button>

              {drillOpen && (
                <div style={{ borderTop: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}>
                  {/* Drill filters */}
                  <div className="px-5 py-3 flex items-center gap-3 flex-wrap"
                    style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.5)" }}>
                    <div className="flex rounded-xl overflow-hidden flex-shrink-0"
                      style={{ border: "1px solid hsl(var(--border))" }}>
                      {(["R1","R2"] as const).map(k => (
                        <button key={k} onClick={() => setDrillKind(k)}
                          className="h-7 px-3 text-[11px] font-black transition-colors"
                          style={{ background: drillKind === k ? "hsl(221 83% 53%)" : "hsl(var(--card))", color: drillKind === k ? "white" : "hsl(var(--muted-foreground))" }}>
                          {k}
                        </button>
                      ))}
                    </div>
                    <div style={{ minWidth: 160 }}>
                      <Select value={drillSubject} onValueChange={setDrillSubject}>
                        <SelectTrigger className="h-7 rounded-xl text-[11px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                          <SelectValue placeholder="Фан" />
                        </SelectTrigger>
                        <SelectContent>
                          {(subjects as Subject[]).map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name_tg}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div style={{ minWidth: 130 }}>
                      <Select value={drillGroup} onValueChange={setDrillGroup}>
                        <SelectTrigger className="h-7 rounded-xl text-[11px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                          <SelectValue placeholder="Гурӯҳ" />
                        </SelectTrigger>
                        <SelectContent>
                          {(groups as Group[]).map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {canLock && drillGroup && drillSubject && (
                      <button onClick={toggleDrillLock}
                        className="flex items-center gap-1.5 h-7 px-3 rounded-xl text-[11px] font-bold transition-all ml-auto"
                        style={{
                          border: `1px solid ${drillLocked ? "hsl(38 92% 44% / 0.4)" : "hsl(var(--border))"}`,
                          background: drillLocked ? "hsl(38 92% 44% / 0.08)" : "hsl(var(--card))",
                          color: drillLocked ? "hsl(38 92% 32%)" : "hsl(var(--foreground))",
                        }}>
                        {drillLocked ? <Unlock style={{ width: 11, height: 11 }} /> : <Lock style={{ width: 11, height: 11 }} />}
                        {drillLocked ? "Кушодан" : "Қулф кардан"}
                      </button>
                    )}
                  </div>

                  {/* Drill table */}
                  {!drillGroup || !drillSubject ? (
                    <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      Фан ва гурӯҳро интихоб кунед
                    </p>
                  ) : drillStudents.length === 0 ? (
                    <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
                  ) : (drillRatings as Rating[]).length === 0 ? (
                    <div className="px-5 py-8 flex items-center gap-3">
                      <AlertCircle style={{ width: 18, height: 18, color: "hsl(38 92% 44%)" }} />
                      <div>
                        <p style={{ fontSize: 13, fontWeight: 700, color: "hsl(var(--foreground))" }}>Баҳо ворид нашудааст</p>
                        <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>
                          Барои ин фан ва гурӯҳ {drillKind} ҳанӯз муаллим баҳо ворид накардааст
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table style={{ borderCollapse: "collapse", width: "100%" }}>
                        <thead>
                          <tr style={{ background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--border))" }}>
                            {["Донишҷӯ", "Баҳо", "Ҳолат"].map((h, i) => (
                              <th key={i} style={{ padding: "8px 16px", textAlign: i === 0 ? "left" : "center", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", minWidth: i === 0 ? 220 : 80 }}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(drillStudents as any[]).map((s: any, idx) => {
                            const r = drillByStudent[s.id];
                            const b = r ? band(r.score) : null;
                            return (
                              <tr key={s.id} style={{ background: idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)", borderBottom: "1px solid hsl(var(--border)/0.4)" }}>
                                <td style={{ padding: "8px 16px" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <Avatar style={{ width: 26, height: 26, borderRadius: 8, flexShrink: 0 }}>
                                      <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 8, background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                                        {sInit(s.first_name, s.last_name)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{s.last_name} {s.first_name}</p>
                                      <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{s.student_id_number}</p>
                                    </div>
                                  </div>
                                </td>
                                <td style={{ padding: "8px 16px", textAlign: "center" }}>
                                  {r ? (
                                    r.score === -1
                                      ? <span style={{ fontSize: 11, fontWeight: 800, color: "hsl(0 84% 42%)", background: "hsl(0 84% 52% / 0.1)", padding: "2px 7px", borderRadius: 6 }}>НБ</span>
                                      : <span style={{ fontSize: 14, fontWeight: 900, color: b?.color ?? "hsl(var(--foreground))" }}>{r.score}</span>
                                  ) : (
                                    <span style={{ color: "hsl(var(--border))", fontSize: 16 }}>—</span>
                                  )}
                                </td>
                                <td style={{ padding: "8px 16px", textAlign: "center" }}>
                                  {b ? (
                                    <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 7, background: b.bg, color: b.color }}>{b.label}</span>
                                  ) : (
                                    <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground)/0.5)" }}>—</span>
                                  )}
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
          </>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   TEACHER VIEW — Score Entry Workspace
   ══════════════════════════════════════════════════════════════════════ */
function TeacherScoreEntry() {
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();
  const { t } = useTranslation();
  const canLock = hasAnyRole(["super_admin","dean","vice_dean","head_of_department"]);

  const [groups,    setGroups]    = useState<any[]>([]);
  const [subjects,  setSubjects]  = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [students,  setStudents]  = useState<any[]>([]);
  const [ratings,   setRatings]   = useState<any[]>([]);
  const [isPeriodActive, setIsPeriodActive] = useState<boolean | null>(null);
  const [teacherGroupIds,   setTeacherGroupIds]   = useState<Set<string> | null>(null);
  const [teacherSubjectIds, setTeacherSubjectIds] = useState<Set<string> | null>(null);
  const [groupId,    setGroupId]    = useState("");
  const [subjectId,  setSubjectId]  = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [kind,       setKind]       = useState<"R1" | "R2">("R1");
  const [search,     setSearch]     = useState("");
  const [scores,  setScores]  = useState<Record<string, string>>({});
  const [saving,  setSaving]  = useState(false);

  useEffect(() => {
    void (async () => {
      const [g, s, sem] = await Promise.all([
        supabase.from("groups").select("id, name").is("deleted_at", null).eq("is_active", true).order("name"),
        supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
        supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      ]);
      setGroups(g.data ?? []); setSubjects(s.data ?? []);
      const sems = sem.data ?? [];
      setSemesters(sems);
      const cur = sems.find((x: any) => x.is_current)?.id ?? sems[0]?.id ?? "";
      setSemesterId(cur);
      if (user) {
        const { data: loads } = await supabase.from("teacher_loads").select("group_id, subject_id").eq("teacher_id", user.id).is("deleted_at", null);
        setTeacherGroupIds(new Set((loads ?? []).map((l: any) => l.group_id)));
        setTeacherSubjectIds(new Set((loads ?? []).map((l: any) => l.subject_id)));
      }
    })();
  }, []);

  useEffect(() => {
    if (!semesterId) { setIsPeriodActive(null); return; }
    void (async () => {
      const { data } = await supabase.from("rating_periods").select("id").eq("semester_id", semesterId).eq("kind", kind).eq("status", "active").maybeSingle();
      setIsPeriodActive(!!data);
    })();
  }, [semesterId, kind]);

  const visibleGroups   = useMemo(() => teacherGroupIds   ? groups.filter(g => teacherGroupIds.has(g.id))   : groups,   [groups, teacherGroupIds]);
  const visibleSubjects = useMemo(() => teacherSubjectIds ? subjects.filter(s => teacherSubjectIds.has(s.id)) : subjects, [subjects, teacherSubjectIds]);

  const loadData = async () => {
    if (!groupId || !subjectId || !semesterId) return;
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => {
      const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name };
    }).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);
    const { data: rt } = await supabase.from("ratings").select("*").eq("group_id", groupId).eq("subject_id", subjectId).eq("semester_id", semesterId);
    setRatings(rt ?? []);
    const sc: Record<string, string> = {};
    (rt ?? []).filter((r: any) => r.kind === kind).forEach((r: any) => { sc[r.student_id] = String(r.score); });
    setScores(sc);
  };
  useEffect(() => { void loadData(); }, [groupId, subjectId, semesterId, kind]);

  const ratingFor = (studentId: string, k: "R1" | "R2") => ratings.find((r: any) => r.student_id === studentId && r.kind === k);
  const isAnyLocked = useMemo(() => ratings.some((r: any) => r.kind === kind && r.is_locked), [ratings, kind]);

  const saveAll = async () => {
    if (!groupId || !subjectId || !semesterId || !user) return;
    setSaving(true);
    const rows = students.filter(s => scores[s.id] !== undefined && scores[s.id] !== "").map(s => ({ group_id: groupId, subject_id: subjectId, semester_id: semesterId, student_id: s.id, kind, score: Number(scores[s.id]), teacher_id: user.id }));
    if (!rows.length) { setSaving(false); return; }
    const { error } = await supabase.from("ratings").upsert(rows, { onConflict: "student_id,subject_id,semester_id,kind" });
    setSaving(false);
    if (error) return toast.error(error.message);
    await logAudit({ action: "ratings.scores_saved", resource_type: "ratings", details: { group_id: groupId, subject_id: subjectId, semester_id: semesterId, kind, count: rows.length }, user_id: user?.id });
    toast.success(t("ratings.saved")); void loadData();
  };

  const toggleLock = async () => {
    if (!canLock) return;
    const lock = !isAnyLocked;
    const { error } = await supabase.from("ratings").update({ is_locked: lock, locked_at: lock ? new Date().toISOString() : null, locked_by: lock ? user?.id : null }).eq("group_id", groupId).eq("subject_id", subjectId).eq("semester_id", semesterId).eq("kind", kind);
    if (error) return toast.error(error.message);
    await logAudit({ action: lock ? "ratings.locked" : "ratings.unlocked", resource_type: "ratings", details: { group_id: groupId, subject_id: subjectId, semester_id: semesterId, kind }, user_id: user?.id });
    toast.success(t("ratings.toggledOk")); void loadData();
  };

  const avgNum = (sid: string): number | null => {
    const r1 = ratingFor(sid, "R1"); const r2 = ratingFor(sid, "R2");
    const vals = [r1?.score, r2?.score].filter((v: any) => v !== undefined && v !== null && v !== -1) as number[];
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  const dirtyCount = useMemo(() => students.filter(s => {
    const committed = ratingFor(s.id, kind);
    const cur = scores[s.id];
    if (!cur && cur !== "0") return false;
    return cur !== (committed ? String(committed.score) : "");
  }).length, [students, scores, ratings, kind]);

  const filtered = useMemo(() => {
    if (!search.trim()) return students;
    const q = search.toLowerCase();
    return students.filter(s => `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.student_id_number ?? ""}`.toLowerCase().includes(q));
  }, [students, search]);

  const periodCfg = isAnyLocked
    ? { label: t("ratings.locked"), color: "hsl(38 92% 32%)", bg: "hsl(38 92% 44% / 0.12)", dot: "hsl(38 92% 44%)" }
    : isPeriodActive === true
    ? { label: t("ratings.periodActive"), color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.12)", dot: "hsl(142 71% 45%)" }
    : isPeriodActive === false
    ? { label: t("ratings.periodInactive"), color: "hsl(0 84% 42%)", bg: "hsl(0 84% 52% / 0.12)", dot: "hsl(0 84% 52%)" }
    : null;

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>
      {/* Header */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t("ratings.period")} · {kind}
          </p>
          <h1 className="text-[22px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>{t("ratings.pageTitle")}</h1>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {canLock && students.length > 0 && (
            <button onClick={toggleLock}
              className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold transition-all"
              style={{ border: `1px solid ${isAnyLocked ? "hsl(38 92% 44% / 0.4)" : "hsl(var(--border))"}`, background: isAnyLocked ? "hsl(38 92% 44% / 0.08)" : "hsl(var(--card))", color: isAnyLocked ? "hsl(38 92% 32%)" : "hsl(var(--foreground))" }}>
              {isAnyLocked ? <Unlock style={{ width: 13, height: 13 }} /> : <Lock style={{ width: 13, height: 13 }} />}
              {isAnyLocked ? t("ratings.unlock") : t("ratings.lock")}
            </button>
          )}
          <TooltipProvider><Tooltip>
            <TooltipTrigger asChild>
              <span>
                <button onClick={saveAll} disabled={saving || isAnyLocked || !groupId || !subjectId || !isPeriodActive}
                  className="flex items-center gap-1.5 h-8 px-4 rounded-xl text-[12px] font-bold transition-all disabled:opacity-40"
                  style={{ background: "hsl(221 83% 53%)", color: "white" }}>
                  <Save style={{ width: 13, height: 13 }} />
                  {saving ? t("common.saving") : t("ratings.submitBtn")}
                  {dirtyCount > 0 && !saving && <span className="ml-1 px-1.5 rounded-full text-[10px] font-black" style={{ background: "rgba(255,255,255,0.25)" }}>{dirtyCount}</span>}
                </button>
              </span>
            </TooltipTrigger>
            {(isAnyLocked || !groupId || !subjectId || !isPeriodActive) && (
              <TooltipContent>{!groupId || !subjectId ? t("ratings.selectBoth") : !isPeriodActive ? t("ratings.periodInactive") : t("ratings.lockedMsg")}</TooltipContent>
            )}
          </Tooltip></TooltipProvider>
        </div>
      </div>

      {/* Sticky toolbar */}
      <div className="sticky top-0 z-20 px-4 md:px-7 py-3 flex items-center gap-3 flex-wrap flex-shrink-0"
        style={{ background: "hsl(var(--card)/0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex rounded-xl overflow-hidden flex-shrink-0" style={{ border: "1px solid hsl(var(--border))" }}>
          {(["R1","R2"] as const).map(k => (
            <button key={k} onClick={() => setKind(k)} className="h-8 px-4 text-[12px] font-black transition-colors"
              style={{ background: kind === k ? "hsl(221 83% 53%)" : "hsl(var(--card))", color: kind === k ? "white" : "hsl(var(--muted-foreground))" }}>
              {k}
            </button>
          ))}
        </div>
        <div style={{ minWidth: 200 }}>
          <Select value={subjectId} onValueChange={setSubjectId}>
            <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <SelectValue placeholder={t("common.subject")} />
            </SelectTrigger>
            <SelectContent>{visibleSubjects.map((s: any) => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name_tg}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div style={{ minWidth: 140 }}>
          <Select value={groupId} onValueChange={setGroupId}>
            <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <SelectValue placeholder={t("common.group")} />
            </SelectTrigger>
            <SelectContent>{visibleGroups.map((g: any) => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div style={{ minWidth: 150 }}>
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{semesters.map((s: any) => <SelectItem key={s.id} value={s.id} className="text-xs">{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {periodCfg && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold ml-auto flex-shrink-0"
            style={{ background: periodCfg.bg, color: periodCfg.color }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: periodCfg.dot, flexShrink: 0 }} />
            {periodCfg.label}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 px-4 md:px-7 py-5 overflow-y-auto">
        {!(groupId && subjectId) ? (
          <EmptyState icon={BarChart3} text={t("ratings.selectBoth")} sub={`${t("ratings.period")} · ${t("common.subject")} · ${t("common.group")}`} />
        ) : (
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 px-4 py-3" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
              <Search style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={t("ratings.search")} className="flex-1 bg-transparent outline-none text-[12px]" style={{ color: "hsl(var(--foreground))" }} />
              <span className="text-[11px] font-bold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length}/{students.length}</span>
            </div>
            {students.length === 0 ? (
              <div className="py-16 text-center" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                <Users style={{ width: 28, height: 28, opacity: 0.3, margin: "0 auto 8px" }} />
                <p className="text-[13px] font-semibold">{t("ratings.noStudents")}</p>
              </div>
            ) : (
              <div className="overflow-x-auto" style={{ background: "hsl(var(--background))" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 640 }}>
                  <thead>
                    <tr style={{ background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--border))" }}>
                      {["Донишҷӯ", "R1", "R2", "Миёна", "Ҳолат", `${kind} ↓`].map((h, i) => (
                        <th key={i} style={{ padding: "10px 14px", textAlign: i === 0 ? "left" : i === 5 ? "right" : "center", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: i === 5 ? "hsl(221 83% 53%)" : "hsl(var(--muted-foreground))", minWidth: i === 0 ? 240 : 80 }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s: any, idx) => {
                      const r1 = ratingFor(s.id, "R1"); const r2 = ratingFor(s.id, "R2");
                      const avg = avgNum(s.id);
                      const b = band(avg);
                      const isDirty = (() => { const committed = ratingFor(s.id, kind); const cur = scores[s.id]; if (!cur && cur !== "0") return false; return cur !== (committed ? String(committed.score) : ""); })();
                      const scoreCell = (r: any) => {
                        if (!r) return <span style={{ color: "hsl(var(--border))", fontSize: 14 }}>—</span>;
                        if (r.score === -1) return <span style={{ fontSize: 11, fontWeight: 800, color: "hsl(0 84% 42%)", background: "hsl(0 84% 52% / 0.1)", padding: "2px 6px", borderRadius: 6 }}>НБ</span>;
                        return <span style={{ fontSize: 13, fontWeight: 800, color: "hsl(var(--foreground))" }}>{r.score}</span>;
                      };
                      return (
                        <tr key={s.id} style={{ background: isDirty ? "hsl(221 83% 53% / 0.04)" : idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)", borderBottom: "1px solid hsl(var(--border)/0.4)" }}>
                          <td style={{ padding: "8px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                              <Avatar style={{ width: 28, height: 28, borderRadius: 9, flexShrink: 0 }}>
                                <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 9, background: b ? `${b.color}22` : "hsl(var(--muted))", color: b?.color ?? "hsl(var(--muted-foreground))" }}>
                                  {sInit(s.first_name, s.last_name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p style={{ fontSize: 12.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{s.last_name} {s.first_name}</p>
                                <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{s.student_id_number}</p>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "8px 14px", textAlign: "center", opacity: kind === "R1" ? 1 : 0.5 }}>{scoreCell(r1)}</td>
                          <td style={{ padding: "8px 14px", textAlign: "center", opacity: kind === "R2" ? 1 : 0.5 }}>{scoreCell(r2)}</td>
                          <td style={{ padding: "8px 14px", textAlign: "center" }}>
                            {avg !== null ? <span style={{ fontSize: 13, fontWeight: 800, color: b?.color ?? "hsl(var(--foreground))" }}>{avg.toFixed(1)}</span> : <span style={{ color: "hsl(var(--border))", fontSize: 14 }}>—</span>}
                          </td>
                          <td style={{ padding: "8px 14px" }}>
                            {b ? <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 8, background: b.bg, color: b.color }}>{b.label}</span> : <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground)/0.4)" }}>—</span>}
                          </td>
                          <td style={{ padding: "6px 14px", textAlign: "right" }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                              <button disabled={isAnyLocked} onClick={() => setScores({ ...scores, [s.id]: "-1" })}
                                style={{ height: 28, padding: "0 8px", borderRadius: 8, fontSize: 10, fontWeight: 800, cursor: isAnyLocked ? "not-allowed" : "pointer", border: `1px solid ${scores[s.id] === "-1" ? "hsl(0 84% 52%)" : "hsl(var(--border))"}`, background: scores[s.id] === "-1" ? "hsl(0 84% 52% / 0.12)" : "hsl(var(--card))", color: scores[s.id] === "-1" ? "hsl(0 84% 42%)" : "hsl(var(--muted-foreground))", transition: "all 0.15s" }}>
                                НБ
                              </button>
                              <input type="number" min={0} max={100} step="0.5" disabled={isAnyLocked}
                                value={scores[s.id] === "-1" ? "" : (scores[s.id] ?? "")}
                                onChange={e => setScores({ ...scores, [s.id]: e.target.value })}
                                style={{ width: 60, height: 28, textAlign: "center", borderRadius: 8, fontSize: 12, fontWeight: 800, border: `1px solid ${isDirty ? "hsl(221 83% 53% / 0.5)" : "hsl(var(--border))"}`, background: isDirty ? "hsl(221 83% 53% / 0.06)" : "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none", opacity: isAnyLocked ? 0.5 : 1 }}
                                onFocus={e => { if (!isAnyLocked) e.target.style.borderColor = "hsl(221 83% 53%)"; }}
                                onBlur={e => { e.target.style.borderColor = isDirty ? "hsl(221 83% 53% / 0.5)" : "hsl(var(--border))"; }}
                              />
                            </div>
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
  );
}

/* ── Shared helpers ── */
function ApcKpi({ icon: Icon, label, value, color, bg }: { icon: any; label: string; value: any; color: string; bg: string }) {
  return (
    <div className="rounded-2xl px-4 py-3 flex items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div style={{ width: 36, height: 36, borderRadius: 12, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon style={{ width: 16, height: 16, color }} />
      </div>
      <div>
        <p style={{ fontSize: 20, fontWeight: 900, color, lineHeight: 1 }}>{value}</p>
        <p style={{ fontSize: 10, fontWeight: 600, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>{label}</p>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, text, sub }: { icon: any; text: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="h-16 w-16 rounded-3xl flex items-center justify-center"
        style={{ background: "hsl(221 83% 53% / 0.08)", border: "1px solid hsl(221 83% 53% / 0.15)" }}>
        <Icon style={{ width: 28, height: 28, color: "hsl(221 83% 53%)" }} />
      </div>
      <div className="text-center">
        <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{text}</p>
        {sub && <p className="text-[12px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{sub}</p>}
      </div>
    </div>
  );
}
