import { useEffect, useMemo, useState } from "react";
import {
  Plus, Pencil, Star, CalendarDays, BookOpen, Clock3, CheckCircle2,
  AlertTriangle, ChevronRight, ChevronDown, ChevronLeft, RefreshCw,
  GraduationCap, Layers, Users, BarChart2, Zap, ArrowRight, Lock,
  Circle, Timer, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SEMESTER_TYPES, useEnumLabels } from "@/lib/enums";
import { motion, AnimatePresence } from "framer-motion";
import type { Database } from "@/integrations/supabase/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  parseISO, format, differenceInDays, isWithinInterval, isAfter,
  isBefore, isToday,
} from "date-fns";

// ── Types ─────────────────────────────────────────────────────────────────────
type SemesterType = Database["public"]["Enums"]["semester_type"];
type RatingPeriodStatus = Database["public"]["Enums"]["rating_period_status"];

interface AcademicYear { id: string; name: string; start_date: string; end_date: string; is_current: boolean; }
interface Semester {
  id: string; academic_year_id: string; type: SemesterType;
  start_date: string; end_date: string;
  r1_start: string | null; r1_end: string | null;
  r2_start: string | null; r2_end: string | null;
  exam_start: string | null; exam_end: string | null;
  is_current: boolean;
}
interface RatingPeriod { id: string; semester_id: string; kind: "R1" | "R2"; start_date: string; end_date: string; closed_at: string | null; status?: RatingPeriodStatus; }
interface Exam { id: string; semester_id: string; exam_date: string; duration_minutes: number; subject_id: string; group_id: string; examiner_id: string; classroom_id: string | null; status: string; session: string; notes: string | null; }
interface ScheduleLesson { id: string; semester_id: string; subject_id: string; teacher_id: string; group_id: string; time_slot_id: string; weekday: string; lesson_kind: string; }
interface Subject { id: string; name_tg: string; name_ru: string; }
interface Group   { id: string; name: string; faculty_id: string | null; }
interface Profile { id: string; user_id: string; first_name: string | null; last_name: string | null; }

type PeriodKey = "r1" | "r2" | "exam" | null;

// ── Accent tokens ─────────────────────────────────────────────────────────────
const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";
const CYAN    = "hsl(187 85% 45%)";

const SEM_COLOR: Record<string, string>  = { autumn: AMBER,   spring: EMERALD, summer: CYAN   };
const SEM_BG:    Record<string, string>  = {
  autumn: "hsl(38 92% 50% / 0.1)", spring: "hsl(160 84% 39% / 0.1)", summer: "hsl(187 85% 45% / 0.1)",
};
const SEM_LABEL: Record<string, string>  = { autumn: "Тирамоҳ", spring: "Баҳор",   summer: "Тобистон" };

const RSTAT_LABEL: Record<string, string> = { draft: "Лоиҳа", active: "Фаъол", closed: "Баста", archived: "Бойгонӣ" };
const RSTAT_COLOR: Record<string, string> = { draft: "hsl(var(--muted-foreground))", active: EMERALD, closed: AMBER, archived: "hsl(var(--muted-foreground)/0.5)" };

// ── Format helpers ────────────────────────────────────────────────────────────
const fmt  = (d?: string | null) => d ? format(parseISO(d), "dd.MM.yyyy") : "—";
const fmtS = (d?: string | null) => d ? format(parseISO(d), "dd.MM")     : "—";
const today = new Date();

function daysLeft(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return differenceInDays(parseISO(dateStr), today);
}

function pctBetween(date: string | null, start: string, end: string): number {
  if (!date) return 0;
  const total = parseISO(end).getTime() - parseISO(start).getTime();
  const pos   = parseISO(date).getTime() - parseISO(start).getTime();
  return Math.max(0, Math.min(100, (pos / total) * 100));
}

function isCurrentPeriod(start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  try { return isWithinInterval(today, { start: parseISO(start), end: parseISO(end) }); }
  catch { return false; }
}

// ── Conflict detector ─────────────────────────────────────────────────────────
function detectConflicts(years: AcademicYear[], sems: Semester[]): string[] {
  const issues: string[] = [];
  for (let i = 0; i < years.length; i++)
    for (let j = i + 1; j < years.length; j++) {
      const a = years[i], b = years[j];
      if (parseISO(a.start_date) < parseISO(b.end_date) && parseISO(b.start_date) < parseISO(a.end_date))
        issues.push(`${a.name} ва ${b.name} санаҳо мепӯшанд`);
    }
  for (const yr of years) {
    const yrSems = sems.filter(s => s.academic_year_id === yr.id);
    for (let i = 0; i < yrSems.length; i++)
      for (let j = i + 1; j < yrSems.length; j++) {
        const a = yrSems[i], b = yrSems[j];
        if (parseISO(a.start_date) < parseISO(b.end_date) && parseISO(b.start_date) < parseISO(a.end_date))
          issues.push(`${yr.name}: ${SEM_LABEL[a.type]} ва ${SEM_LABEL[b.type]} мепӯшанд`);
      }
    for (const sem of yrSems) {
      if (sem.r1_end && sem.r2_start && sem.r1_end > sem.r2_start)
        issues.push(`${yr.name}/${SEM_LABEL[sem.type]}: R2 бояд баъд аз R1 бошад`);
      if (sem.r2_end && sem.exam_start && sem.r2_end > sem.exam_start)
        issues.push(`${yr.name}/${SEM_LABEL[sem.type]}: Имтиҳон бояд баъд аз R2 бошад`);
    }
  }
  return issues;
}

// ── Visual timeline bar ───────────────────────────────────────────────────────
function TimelineBand({ sem, yearStart, yearEnd }: { sem: Semester; yearStart: string; yearEnd: string }) {
  const left  = pctBetween(sem.start_date, yearStart, yearEnd);
  const right = pctBetween(sem.end_date,   yearStart, yearEnd);
  const col   = SEM_COLOR[sem.type] ?? BLUE;
  const r1l   = pctBetween(sem.r1_start,   yearStart, yearEnd);
  const r1r   = pctBetween(sem.r1_end,     yearStart, yearEnd);
  const r2l   = pctBetween(sem.r2_start,   yearStart, yearEnd);
  const r2r   = pctBetween(sem.r2_end,     yearStart, yearEnd);
  const exl   = pctBetween(sem.exam_start, yearStart, yearEnd);
  const exr   = pctBetween(sem.exam_end,   yearStart, yearEnd);
  const todPct = isWithinInterval(today, { start: parseISO(yearStart), end: parseISO(yearEnd) })
    ? pctBetween(today.toISOString(), yearStart, yearEnd) : null;

  return (
    <div className="relative w-full h-8 rounded-lg overflow-hidden" style={{ background: "hsl(var(--muted)/0.2)" }}>
      {/* Semester fill */}
      <div className="absolute top-0 bottom-0"
        style={{ left: `${left}%`, width: `${right - left}%`, background: col + "30", borderLeft: `2px solid ${col}`, borderRight: `2px solid ${col}` }} />
      {/* Period bands at bottom */}
      {sem.r1_start && <div className="absolute bottom-0 h-[5px]"
        style={{ left: `${r1l}%`, width: `${r1r - r1l}%`, background: BLUE + "dd" }} />}
      {sem.r2_start && <div className="absolute bottom-0 h-[5px]"
        style={{ left: `${r2l}%`, width: `${r2r - r2l}%`, background: VIOLET + "dd" }} />}
      {sem.exam_start && <div className="absolute bottom-0 h-[5px]"
        style={{ left: `${exl}%`, width: `${exr - exl}%`, background: ROSE + "dd" }} />}
      {/* Today */}
      {todPct !== null && (
        <div className="absolute top-0 bottom-0 w-[2px] z-20"
          style={{ left: `${todPct}%`, background: ROSE, boxShadow: `0 0 6px ${ROSE}` }} />
      )}
      {/* Semester label */}
      <div className="absolute top-0 bottom-5 flex items-center justify-center text-[9px] font-bold pointer-events-none"
        style={{ left: `${left}%`, width: `${right - left}%`, color: col }}>
        <span className="truncate px-1">{SEM_LABEL[sem.type]?.toUpperCase()}</span>
      </div>
    </div>
  );
}

// ── Period Stat Chip ──────────────────────────────────────────────────────────
function StatChip({ icon: Icon, value, label, color }: { icon: React.FC<any>; value: number | string; label: string; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="h-3 w-3 flex-shrink-0" style={{ color }} />
      <span className="text-[12px] font-semibold" style={{ color }}>{value}</span>
      <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
    </div>
  );
}

// ── Deadline Badge ────────────────────────────────────────────────────────────
function DeadlinePill({ label, dateStr }: { label: string; dateStr: string | null }) {
  if (!dateStr) return null;
  const d = daysLeft(dateStr);
  if (d === null || d < 0) return null;
  const urgent = d <= 7;
  const color = d === 0 ? ROSE : d <= 3 ? ROSE : d <= 7 ? AMBER : EMERALD;
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
      style={{ background: color + "15", color, border: `1px solid ${color}30` }}>
      {urgent && <Timer className="h-3 w-3" />}
      {label}: {fmt(dateStr)} ({d === 0 ? "бугун" : `${d} рӯз`})
    </div>
  );
}

// ── Teacher name helper ───────────────────────────────────────────────────────
function tName(p: Profile | undefined): string {
  if (!p) return "—";
  const parts = [p.last_name, p.first_name].filter(Boolean);
  return parts.length ? parts.join(" ") : "—";
}

// ─────────────────────────────────────────────────────────────────────────────
// ── PERIOD DETAIL PANEL ──────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
function PeriodPanel({
  period, sem, subjects, groups, teachers, lessons, exams, ratingPeriods,
}: {
  period: PeriodKey;
  sem: Semester;
  subjects: Subject[];
  groups: Group[];
  teachers: Profile[];
  lessons: ScheduleLesson[];
  exams: Exam[];
  ratingPeriods: RatingPeriod[];
}) {
  if (!period) return null;

  const subMap   = new Map(subjects.map(s => [s.id, s]));
  const grpMap   = new Map(groups.map(g => [g.id, g]));
  const tchrMap  = new Map(teachers.map(t => [t.user_id, t]));

  let periodStart: string | null = null;
  let periodEnd:   string | null = null;
  let periodColor = BLUE;
  let periodLabel = "";

  if (period === "r1")   { periodStart = sem.r1_start;   periodEnd = sem.r1_end;   periodColor = BLUE;   periodLabel = "R1 — Рейтинги 1"; }
  if (period === "r2")   { periodStart = sem.r2_start;   periodEnd = sem.r2_end;   periodColor = VIOLET; periodLabel = "R2 — Рейтинги 2"; }
  if (period === "exam") { periodStart = sem.exam_start; periodEnd = sem.exam_end; periodColor = ROSE;   periodLabel = "Давраи имтиҳон"; }

  const isCurrent = isCurrentPeriod(periodStart, periodEnd);
  const dl = daysLeft(periodEnd);
  const rp = ratingPeriods.find(r => r.kind === period?.toUpperCase());

  // Subjects in this semester (all lessons)
  const uniqueSubIds  = [...new Set(lessons.map(l => l.subject_id))];
  const uniqueGrpIds  = [...new Set(lessons.map(l => l.group_id))];
  const uniqueTchrIds = [...new Set(lessons.map(l => l.teacher_id))];

  // For exam period: filter by exam_date within period
  const periodExams = period === "exam"
    ? exams.filter(ex => {
        if (!periodStart || !periodEnd) return false;
        try { return isWithinInterval(parseISO(ex.exam_date), { start: parseISO(periodStart), end: parseISO(periodEnd) }); }
        catch { return false; }
      })
    : exams;

  // Teacher load: lessons per teacher
  const teacherLoad = uniqueTchrIds.map(tid => ({
    id: tid,
    profile: tchrMap.get(tid),
    count: lessons.filter(l => l.teacher_id === tid).length,
  })).sort((a, b) => b.count - a.count);

  // Upcoming deadline
  const dl2Exam = daysLeft(sem.exam_start);

  if (!periodStart) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Circle className="h-8 w-8 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          {period === "r1" ? "R1" : period === "r2" ? "R2" : "Имтиҳон"} давра ворид нашудааст
        </p>
        <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground)/0.6)" }}>Семестрро вироиш кунед ва санаҳоро илова намоед</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Period header */}
      <div className="rounded-2xl p-5" style={{
        background: "hsl(var(--card))",
        border: `1px solid ${periodColor}40`,
        boxShadow: isCurrent ? `0 0 0 1px ${periodColor}20, 0 4px 24px ${periodColor}10` : undefined,
      }}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="h-2 w-2 rounded-full" style={{ background: periodColor }} />
              <span className="text-[15px] font-black" style={{ color: periodColor }}>{periodLabel}</span>
              {isCurrent && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: periodColor + "20", color: periodColor }}>ФАЪОЛ ҲОЗИР</span>}
            </div>
            <p className="text-[13px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
              {fmt(periodStart)} — {fmt(periodEnd)}
              {dl !== null && dl >= 0 && <span> · {dl === 0 ? "бугун итмом меёбад" : `${dl} рӯз боқимонда`}</span>}
              {dl !== null && dl < 0 && <span style={{ color: "hsl(var(--muted-foreground)/0.6)" }}> · гузашт</span>}
            </p>
          </div>
          {/* Rating period status for R1/R2 */}
          {rp && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12px] font-semibold"
              style={{ background: (RSTAT_COLOR[rp.status ?? "draft"] ?? RSTAT_COLOR.draft) + "15", color: RSTAT_COLOR[rp.status ?? "draft"] ?? RSTAT_COLOR.draft, border: `1px solid ${RSTAT_COLOR[rp.status ?? "draft"] ?? RSTAT_COLOR.draft}30` }}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Рейтинг: {RSTAT_LABEL[rp.status ?? "draft"]}
            </div>
          )}
          {(period === "r1" || period === "r2") && !rp && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12px] font-semibold"
              style={{ background: "hsl(var(--muted)/0.4)", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
              <AlertTriangle className="h-3.5 w-3.5" />
              Рейтинг ворид нашудааст
            </div>
          )}
        </div>

        {/* Mini progress bar */}
        {periodStart && periodEnd && (
          <div className="mt-4 relative h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted)/0.3)" }}>
            {isCurrent && (() => {
              const prog = pctBetween(today.toISOString(), periodStart, periodEnd);
              return <div className="absolute left-0 top-0 bottom-0 rounded-full" style={{ width: `${prog}%`, background: periodColor }} />;
            })()}
            {!isCurrent && isAfter(today, parseISO(periodEnd)) && (
              <div className="absolute left-0 top-0 bottom-0 w-full rounded-full" style={{ background: periodColor + "60" }} />
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* ── Subjects ─────────────────────────────────────────────────── */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4" style={{ color: BLUE }} />
            <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Фанҳои фаъол</span>
            <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: BLUE + "15", color: BLUE }}>{uniqueSubIds.length}</span>
          </div>
          {uniqueSubIds.length === 0 ? (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дарсбандӣ ворид нашудааст</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {uniqueSubIds.map(sid => {
                const sub = subMap.get(sid);
                return (
                  <span key={sid} className="text-[11.5px] font-medium px-2.5 py-1 rounded-lg"
                    style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}>
                    {sub?.name_tg ?? sub?.name_ru ?? "—"}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Groups ───────────────────────────────────────────────────── */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-4 w-4" style={{ color: VIOLET }} />
            <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳҳо</span>
            <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: VIOLET + "15", color: VIOLET }}>{uniqueGrpIds.length}</span>
          </div>
          {uniqueGrpIds.length === 0 ? (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ ворид нашудааст</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {uniqueGrpIds.map(gid => {
                const grp = grpMap.get(gid);
                return (
                  <span key={gid} className="text-[11.5px] font-medium px-2.5 py-1 rounded-lg"
                    style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}>
                    {grp?.name ?? "—"}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Teacher Load ─────────────────────────────────────────────── */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4" style={{ color: EMERALD }} />
            <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Омӯзгорон</span>
            <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: EMERALD + "15", color: EMERALD }}>{teacherLoad.length}</span>
          </div>
          {teacherLoad.length === 0 ? (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгор ворид нашудааст</p>
          ) : (
            <div className="space-y-2">
              {teacherLoad.slice(0, 6).map(({ id, profile, count }) => {
                const maxCount = teacherLoad[0].count || 1;
                return (
                  <div key={id}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[11.5px] truncate" style={{ color: "hsl(var(--foreground))" }}>{tName(profile)}</span>
                      <span className="text-[10.5px] font-semibold ml-2 flex-shrink-0" style={{ color: EMERALD }}>{count} дарс/ҳафта</span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted)/0.3)" }}>
                      <div className="h-full rounded-full" style={{ width: `${(count / maxCount) * 100}%`, background: EMERALD }} />
                    </div>
                  </div>
                );
              })}
              {teacherLoad.length > 6 && (
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  +{teacherLoad.length - 6} омӯзгор бештар…
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Exams ────────────────────────────────────────────────────── */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 mb-3">
            <GraduationCap className="h-4 w-4" style={{ color: ROSE }} />
            <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {period === "exam" ? "Имтиҳонҳо" : "Имтиҳонҳои семестр"}
            </span>
            <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: ROSE + "15", color: ROSE }}>{periodExams.length}</span>
          </div>
          {periodExams.length === 0 ? (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳон банақша гирифта нашудааст</p>
          ) : (
            <div className="space-y-2">
              {periodExams.slice(0, 5).map(ex => {
                const sub  = subMap.get(ex.subject_id);
                const grp  = grpMap.get(ex.group_id);
                const dl3  = daysLeft(ex.exam_date);
                const past = dl3 !== null && dl3 < 0;
                return (
                  <div key={ex.id} className="flex items-center gap-2 py-1 border-b" style={{ borderColor: "hsl(var(--border)/0.4)" }}>
                    <div className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: past ? "hsl(var(--muted-foreground)/0.4)" : ROSE }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold truncate" style={{ color: past ? "hsl(var(--muted-foreground))" : "hsl(var(--foreground))" }}>
                        {sub?.name_tg ?? sub?.name_ru ?? "—"} · {grp?.name ?? "—"}
                      </p>
                      <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {fmt(ex.exam_date)} · {ex.duration_minutes} дақ.
                      </p>
                    </div>
                    {!past && dl3 !== null && dl3 <= 14 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: ROSE + "20", color: ROSE }}>{dl3}р</span>
                    )}
                  </div>
                );
              })}
              {periodExams.length > 5 && (
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>+{periodExams.length - 5} бештар…</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Deadlines ─────────────────────────────────────────────────────── */}
      {(() => {
        const pills = [
          { label: "R1 итмом",     date: sem.r1_end     },
          { label: "R2 итмом",     date: sem.r2_end     },
          { label: "Имтиҳон оғоз", date: sem.exam_start },
          { label: "Имтиҳон итмом",date: sem.exam_end   },
          { label: "Семестр итмом",date: sem.end_date   },
        ].filter(p => { const d = daysLeft(p.date); return d !== null && d >= 0 && d <= 30; });
        if (pills.length === 0) return null;
        return (
          <div className="rounded-2xl p-4 flex flex-wrap gap-2 items-start"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 w-full mb-1">
              <Timer className="h-4 w-4" style={{ color: AMBER }} />
              <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Наздик дедлайнҳо</span>
            </div>
            {pills.map(p => <DeadlinePill key={p.label} label={p.label} dateStr={p.date} />)}
          </div>
        );
      })()}
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── SEMESTER WORKSPACE ───────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
function SemesterWorkspace({
  sem, year, subjects, groups, teachers, lessons, exams, ratingPeriods,
  onEdit, canWrite,
}: {
  sem: Semester; year: AcademicYear;
  subjects: Subject[]; groups: Group[]; teachers: Profile[];
  lessons: ScheduleLesson[]; exams: Exam[]; ratingPeriods: RatingPeriod[];
  onEdit: (s: Semester) => void; canWrite: boolean;
}) {
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>(null);
  const col = SEM_COLOR[sem.type] ?? BLUE;

  // Auto-select current period
  useEffect(() => {
    if (isCurrentPeriod(sem.r1_start, sem.r1_end))   { setSelectedPeriod("r1");   return; }
    if (isCurrentPeriod(sem.r2_start, sem.r2_end))   { setSelectedPeriod("r2");   return; }
    if (isCurrentPeriod(sem.exam_start, sem.exam_end)){ setSelectedPeriod("exam"); return; }
  }, [sem.id]);

  const semLessons = lessons.filter(l => l.semester_id === sem.id);
  const semExams   = exams.filter(e => e.semester_id === sem.id);
  const semRP      = ratingPeriods.filter(r => r.semester_id === sem.id);

  const totalDays     = differenceInDays(parseISO(sem.end_date), parseISO(sem.start_date)) || 1;
  const uniqueSubs    = [...new Set(semLessons.map(l => l.subject_id))].length;
  const uniqueGrps    = [...new Set(semLessons.map(l => l.group_id))].length;
  const uniqueTchrs   = [...new Set(semLessons.map(l => l.teacher_id))].length;

  // Progress into semester
  const progress = isWithinInterval(today, { start: parseISO(sem.start_date), end: parseISO(sem.end_date) })
    ? pctBetween(today.toISOString(), sem.start_date, sem.end_date) : null;

  const periods: { key: PeriodKey; label: string; start: string | null; end: string | null; color: string }[] = [
    { key: "r1",   label: "R1 — Рейтинги 1", start: sem.r1_start,   end: sem.r1_end,   color: BLUE   },
    { key: "r2",   label: "R2 — Рейтинги 2", start: sem.r2_start,   end: sem.r2_end,   color: VIOLET },
    { key: "exam", label: "Имтиҳон",          start: sem.exam_start, end: sem.exam_end, color: ROSE   },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Semester header card */}
      <div className="rounded-2xl p-5 w-full" style={{
        background: "hsl(var(--card))",
        border: `1px solid ${col}40`,
        boxShadow: sem.is_current ? `0 0 0 1px ${col}20, 0 8px 32px ${col}08` : undefined,
      }}>
        <div className="flex items-start gap-6 flex-wrap mb-4">
          {/* Left: title + dates */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[22px] font-black" style={{ color: col }}>{SEM_LABEL[sem.type]}</span>
              {sem.is_current && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: col + "20", color: col, border: `1px solid ${col}40` }}>ҶОРӢ</span>
              )}
            </div>
            <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              {fmt(sem.start_date)} — {fmt(sem.end_date)} · {totalDays} рӯз
            </p>
          </div>
          {/* Right: stat chips */}
          <div className="flex items-center gap-6 flex-wrap">
            <StatChip icon={Layers}        value={uniqueSubs}          label="фан"      color={BLUE}    />
            <StatChip icon={Users}         value={uniqueGrps}          label="гурӯҳ"    color={VIOLET}  />
            <StatChip icon={BookOpen}      value={uniqueTchrs}         label="омӯзгор"  color={EMERALD} />
            <StatChip icon={GraduationCap} value={semExams.length}     label="имтиҳон"  color={ROSE}    />
            {semRP.length > 0 && <StatChip icon={BarChart2} value={semRP.map(r => r.kind).join(" + ")} label="рейтинг" color={AMBER} />}
            {canWrite && (
              <button onClick={() => onEdit(sem)}
                className="flex items-center gap-1.5 px-3 h-8 rounded-xl text-[12px] font-semibold transition-colors hover:opacity-80"
                style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}>
                <Pencil className="h-3.5 w-3.5" />Вироиш
              </button>
            )}
          </div>
        </div>

        {/* Full-semester timeline with progress */}
        <div className="relative h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted)/0.3)" }}>
          {progress !== null && (
            <div className="absolute left-0 top-0 bottom-0 rounded-full transition-all"
              style={{ width: `${progress}%`, background: col }} />
          )}
        </div>
        {progress !== null && (
          <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
            {Math.round(progress)}% семестр гузашт · {daysLeft(sem.end_date)} рӯз боқимонда
          </p>
        )}
      </div>

      {/* ── No schedule banner ─────────────────────────────────────────── */}
      {semLessons.length === 0 && (
        <div className="flex items-start gap-3 rounded-2xl px-5 py-4"
          style={{ background: AMBER + "10", border: `1px solid ${AMBER}30` }}>
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: AMBER }} />
          <div>
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              Ин семестр барои дарсбандӣ ворид нашудааст
            </p>
            <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Давраҳо муайян карда шуданд, аммо дарсбандӣ (schedule_lessons) ҳанӯз ворид нашудааст.
              Барои пур кардан ба саҳифаи "Ҷадвали дарсӣ" гузаред.
            </p>
          </div>
        </div>
      )}

      {/* ── Period cards (clickable) ────────────────────────────────────── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3 flex items-center gap-1.5"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          <Zap className="h-3.5 w-3.5" />Давраҳо — клик кунед барои маълумот
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {periods.map(({ key, label, start, end, color }) => {
            const isCur    = isCurrentPeriod(start, end);
            const isPast   = end && isAfter(today, parseISO(end));
            const isActive = selectedPeriod === key;
            const dl2      = daysLeft(end);
            const rp       = semRP.find(r => r.kind === key?.toUpperCase());

            return (
              <button key={key}
                onClick={() => setSelectedPeriod(isActive ? null : key)}
                className="text-left rounded-2xl p-4 transition-all cursor-pointer"
                style={{
                  background: isActive ? color + "18" : "hsl(var(--card))",
                  border: isActive ? `1px solid ${color}60` : isCur ? `1px solid ${color}40` : "1px solid hsl(var(--border))",
                  boxShadow: isCur && !isActive ? `0 0 0 1px ${color}20` : isActive ? `0 0 0 2px ${color}30` : undefined,
                  opacity: isPast && !start ? 0.5 : 1,
                }}>
                {/* Period label */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-black" style={{ color }}>{label}</span>
                  {isCur && <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />}
                  {isPast && !isCur && <Lock className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground)/0.4)" }} />}
                </div>

                {!start ? (
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground)/0.5)" }}>Ворид нашудааст</p>
                ) : (
                  <>
                    <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {fmtS(start)} — {fmtS(end)}
                    </p>
                    {isCur && dl2 !== null && (
                      <p className="text-[11px] mt-1" style={{ color }}>
                        {dl2 === 0 ? "Бугун итмом" : `${dl2} рӯз боқимонда`}
                      </p>
                    )}
                    {!isCur && isPast && (
                      <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground)/0.6)" }}>Гузашт</p>
                    )}
                    {!isCur && !isPast && dl2 !== null && (
                      <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {dl2} рӯз дигар
                      </p>
                    )}
                    {/* Rating status badge */}
                    {rp && (
                      <div className="mt-2 flex items-center gap-1 text-[10.5px] font-semibold"
                        style={{ color: RSTAT_COLOR[rp.status ?? "draft"] ?? RSTAT_COLOR.draft }}>
                        <CheckCircle2 className="h-3 w-3" />
                        {RSTAT_LABEL[rp.status ?? "draft"]}
                      </div>
                    )}
                    {(key === "r1" || key === "r2") && !rp && (
                      <div className="mt-2 flex items-center gap-1 text-[10.5px] font-semibold"
                        style={{ color: "hsl(var(--muted-foreground))" }}>
                        <AlertTriangle className="h-3 w-3" />
                        Рейтинг нест
                      </div>
                    )}
                  </>
                )}
                {/* Arrow indicator */}
                <div className="mt-3 flex items-center justify-end">
                  {isActive
                    ? <ChevronDown className="h-3.5 w-3.5" style={{ color }} />
                    : <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground)/0.5)" }} />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Period detail panel ─────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {selectedPeriod && (
          <PeriodPanel
            key={selectedPeriod}
            period={selectedPeriod}
            sem={sem}
            subjects={subjects}
            groups={groups}
            teachers={teachers}
            lessons={semLessons}
            exams={semExams}
            ratingPeriods={semRP}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── MAIN PAGE ────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
export default function AcademicCalendarPage() {
  const labels = useEnumLabels();
  const qc     = useQueryClient();
  const { hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(["super_admin", "rector"]);

  // Navigation state
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null);
  const [selectedSemId,  setSelectedSemId]  = useState<string | null>(null);

  // Dialogs
  const [yOpen, setYOpen] = useState(false);
  const [sOpen, setSOpen] = useState(false);
  const [yEditing, setYEditing] = useState<AcademicYear | null>(null);
  const [sEditing, setSEditing] = useState<Semester | null>(null);
  const [yForm, setYForm] = useState({ name: "", start_date: "", end_date: "", is_current: false });
  const [sForm, setSForm] = useState<{
    academic_year_id: string; type: SemesterType; start_date: string; end_date: string;
    r1_start: string; r1_end: string; r2_start: string; r2_end: string;
    exam_start: string; exam_end: string; is_current: boolean;
  }>({ academic_year_id: "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false });

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: years = [], isLoading: yLoading, refetch: refetchYears } = useQuery({
    queryKey: ["acc-years"],
    queryFn: async () => {
      const { data, error } = await supabase.from("academic_years").select("*").order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AcademicYear[];
    },
  });

  const { data: sems = [], refetch: refetchSems } = useQuery({
    queryKey: ["acc-sems"],
    queryFn: async () => {
      const { data, error } = await supabase.from("semesters").select("*").order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Semester[];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["acc-subjects"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, name_ru").is("deleted_at", null);
      return (data ?? []) as Subject[];
    },
    staleTime: 30 * 60_000,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["acc-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null);
      return (data ?? []) as Group[];
    },
    staleTime: 30 * 60_000,
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["acc-teachers"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, user_id, first_name, last_name")
        .is("deleted_at", null);
      return (data ?? []) as Profile[];
    },
    staleTime: 30 * 60_000,
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ["acc-lessons"],
    queryFn: async () => {
      const { data } = await supabase.from("schedule_lessons")
        .select("id, semester_id, subject_id, teacher_id, group_id, time_slot_id, weekday, lesson_kind")
        .limit(10000);
      return (data ?? []) as ScheduleLesson[];
    },
    staleTime: 10 * 60_000,
  });

  const { data: exams = [] } = useQuery({
    queryKey: ["acc-exams"],
    queryFn: async () => {
      const { data } = await supabase.from("exams")
        .select("id, semester_id, exam_date, duration_minutes, subject_id, group_id, examiner_id, classroom_id, status, session, notes")
        .limit(5000);
      return (data ?? []) as Exam[];
    },
    staleTime: 10 * 60_000,
  });

  const { data: ratingPeriods = [] } = useQuery({
    queryKey: ["acc-rating-periods"],
    queryFn: async () => {
      const { data } = await supabase.from("rating_periods")
        .select("id, semester_id, kind, start_date, end_date, closed_at");
      return (data ?? []) as RatingPeriod[];
    },
    staleTime: 5 * 60_000,
  });

  const reload = () => { void refetchYears(); void refetchSems(); void qc.invalidateQueries(); };

  // Derived
  const currentYear = years.find(y => y.is_current);
  const currentSem  = sems.find(s => s.is_current);
  const conflicts   = useMemo(() => detectConflicts(years, sems), [years, sems]);

  const selectedYear = years.find(y => y.id === selectedYearId) ?? null;
  const selectedSem  = sems.find(s => s.id === selectedSemId) ?? null;
  const yearSems = useMemo(() =>
    sems.filter(s => s.academic_year_id === selectedYearId)
      .sort((a, b) => a.start_date.localeCompare(b.start_date)),
  [sems, selectedYearId]);

  // Auto-navigate to current year on load
  useEffect(() => {
    if (currentYear && !selectedYearId) {
      setSelectedYearId(currentYear.id);
      if (currentSem) setSelectedSemId(currentSem.id);
    }
  }, [currentYear, currentSem]);

  // When year changes or sems load, auto-select its current (or first) semester
  useEffect(() => {
    if (selectedYearId && sems.length > 0) {
      const yrSems = sems.filter(s => s.academic_year_id === selectedYearId);
      const cur = yrSems.find(s => s.is_current) ?? yrSems[0] ?? null;
      setSelectedSemId(cur?.id ?? null);
    }
  }, [selectedYearId, sems]);

  // ── CRUD ─────────────────────────────────────────────────────────────────
  const openYearCreate = () => { setYEditing(null); setYForm({ name: "", start_date: "", end_date: "", is_current: false }); setYOpen(true); };
  const openYearEdit   = (y: AcademicYear) => { setYEditing(y); setYForm({ name: y.name, start_date: y.start_date, end_date: y.end_date, is_current: y.is_current }); setYOpen(true); };
  const saveYear = async () => {
    if (!yForm.name || !yForm.start_date || !yForm.end_date) return toast.error("Майдонҳои ҳатмиро пур кунед");
    if (yForm.start_date >= yForm.end_date) return toast.error("Санаи оғоз бояд пеш аз итмом бошад");
    const others = years.filter(y => !yEditing || y.id !== yEditing.id);
    for (const o of others)
      if (yForm.start_date < o.end_date && o.start_date < yForm.end_date)
        return toast.error(`${o.name} бо ин санаҳо мепӯшад`);
    if (yForm.is_current) await supabase.from("academic_years").update({ is_current: false }).eq("is_current", true);
    const { error } = yEditing
      ? await supabase.from("academic_years").update(yForm).eq("id", yEditing.id)
      : await supabase.from("academic_years").insert(yForm);
    if (error) return toast.error(error.message);
    toast.success("Сабт шуд"); setYOpen(false); reload();
  };
  const setYearCurrent = async (y: AcademicYear) => {
    await supabase.from("academic_years").update({ is_current: false }).eq("is_current", true);
    const { error } = await supabase.from("academic_years").update({ is_current: true }).eq("id", y.id);
    if (error) return toast.error(error.message);
    toast.success(`${y.name} ҷорӣ шуд`); reload();
  };

  const openSemCreate = (yearId?: string) => {
    setSEditing(null);
    setSForm({ academic_year_id: yearId ?? selectedYearId ?? years[0]?.id ?? "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false });
    setSOpen(true);
  };
  const openSemEdit = (s: Semester) => {
    setSEditing(s);
    setSForm({ academic_year_id: s.academic_year_id, type: s.type, start_date: s.start_date, end_date: s.end_date, r1_start: s.r1_start ?? "", r1_end: s.r1_end ?? "", r2_start: s.r2_start ?? "", r2_end: s.r2_end ?? "", exam_start: s.exam_start ?? "", exam_end: s.exam_end ?? "", is_current: s.is_current });
    setSOpen(true);
  };
  const saveSem = async () => {
    if (!sForm.academic_year_id || !sForm.start_date || !sForm.end_date) return toast.error("Майдонҳои ҳатмиро пур кунед");
    if (sForm.start_date >= sForm.end_date) return toast.error("Санаи оғоз бояд пеш аз итмом бошад");
    if (sForm.r1_start && sForm.r1_end && sForm.r1_start >= sForm.r1_end) return toast.error("R1: оғоз бояд пеш аз итмом бошад");
    if (sForm.r2_start && sForm.r2_end && sForm.r2_start >= sForm.r2_end) return toast.error("R2: оғоз бояд пеш аз итмом бошад");
    if (sForm.r1_end && sForm.r2_start && sForm.r1_end > sForm.r2_start) return toast.error("R2 бояд баъд аз R1 бошад");
    if (sForm.r2_end && sForm.exam_start && sForm.r2_end > sForm.exam_start) return toast.error("Имтиҳон бояд баъд аз R2 бошад");
    const siblings = sems.filter(s => s.academic_year_id === sForm.academic_year_id && (!sEditing || s.id !== sEditing.id));
    for (const sib of siblings)
      if (sForm.start_date < sib.end_date && sib.start_date < sForm.end_date)
        return toast.error(`${SEM_LABEL[sib.type]} бо ин санаҳо мепӯшад`);
    if (sForm.is_current) await supabase.from("semesters").update({ is_current: false }).eq("is_current", true);
    const payload = { ...sForm, r1_start: sForm.r1_start || null, r1_end: sForm.r1_end || null, r2_start: sForm.r2_start || null, r2_end: sForm.r2_end || null, exam_start: sForm.exam_start || null, exam_end: sForm.exam_end || null };
    const { error } = sEditing
      ? await supabase.from("semesters").update(payload).eq("id", sEditing.id)
      : await supabase.from("semesters").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Сабт шуд"); setSOpen(false); reload();
  };
  const setSemCurrent = async (s: Semester) => {
    await supabase.from("semesters").update({ is_current: false }).eq("is_current", true);
    const yr = years.find(y => y.id === s.academic_year_id);
    if (yr && !yr.is_current) {
      await supabase.from("academic_years").update({ is_current: false }).eq("is_current", true);
      await supabase.from("academic_years").update({ is_current: true }).eq("id", yr.id);
    }
    await supabase.from("semesters").update({ is_current: true }).eq("id", s.id);
    toast.success(`${SEM_LABEL[s.type]} ҷорӣ шуд`); reload();
  };

  // ── Breadcrumb nav level ──────────────────────────────────────────────────
  const level = !selectedYearId ? "years" : !selectedSem ? "year" : "semester";

  // ────────────────────────────────────────────────────────────────────────────
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7" style={{ minHeight: "calc(100vh - 56px)", background: "hsl(var(--background))" }}>
      <div className="p-4 md:p-6 space-y-5 w-full">

        {/* ── Top bar ──────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            <button onClick={() => { setSelectedYearId(null); setSelectedSemId(null); }}
              className={`font-semibold transition-colors hover:text-[hsl(var(--foreground))] ${!selectedYearId ? "text-[hsl(var(--foreground))]" : ""}`}>
              Тақвим
            </button>
            {selectedYear && (
              <>
                <ChevronRight className="h-3.5 w-3.5" />
                <button onClick={() => setSelectedSemId(null)}
                  className={`font-semibold transition-colors hover:text-[hsl(var(--foreground))] ${!selectedSem ? "text-[hsl(var(--foreground))]" : ""}`}>
                  {selectedYear.name}
                </button>
              </>
            )}
            {selectedSem && (
              <>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="font-bold" style={{ color: SEM_COLOR[selectedSem.type] }}>
                  {SEM_LABEL[selectedSem.type]}
                </span>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {conflicts.length > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold"
                style={{ background: AMBER + "15", color: AMBER, border: `1px solid ${AMBER}30` }}>
                <AlertTriangle className="h-3.5 w-3.5" />{conflicts.length} зиддият
              </div>
            )}
            {canWrite && (
              <>
                <Button size="sm" variant="outline" className="gap-1.5 rounded-xl h-8 text-[12px]"
                  onClick={() => openSemCreate(selectedYearId ?? undefined)} disabled={years.length === 0}>
                  <Plus className="h-3.5 w-3.5" />Семестр
                </Button>
                <Button size="sm" className="gap-1.5 rounded-xl h-8 text-[12px]" onClick={openYearCreate}>
                  <Plus className="h-3.5 w-3.5" />Соли нав
                </Button>
              </>
            )}
          </div>
        </div>

        {/* ── Conflicts banner ──────────────────────────────────────────── */}
        <AnimatePresence>
          {conflicts.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="rounded-2xl p-4 space-y-1"
              style={{ background: AMBER + "0d", border: `1px solid ${AMBER}25` }}>
              {conflicts.map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-[12px]">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" style={{ color: AMBER }} />
                  <span style={{ color: "hsl(var(--foreground))" }}>{c}</span>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* LEVEL 1: YEARS LIST                                               */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <AnimatePresence mode="wait">
          {level === "years" && (
            <motion.div key="years" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
                <h1 className="text-[22px] font-black" style={{ color: "hsl(var(--foreground))" }}>Academic Control Center</h1>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Соли таҳсилиро интихоб кунед ва ба Workspace ворид шавед
                </p>
              </div>

              {yLoading ? (
                <div className="py-16 flex items-center justify-center gap-3">
                  <RefreshCw className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ…</span>
                </div>
              ) : years.length === 0 ? (
                <div className="rounded-2xl p-14 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <CalendarDays className="h-12 w-12 mx-auto mb-4" style={{ color: "hsl(var(--muted-foreground)/0.2)" }} />
                  <p className="text-[14px] font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>Соли таҳсилӣ мавҷуд нест</p>
                  <p className="text-[12px] mb-5" style={{ color: "hsl(var(--muted-foreground))" }}>Барои оғоз соли нав илова кунед</p>
                  {canWrite && (
                    <Button onClick={openYearCreate} className="gap-1.5 rounded-xl"><Plus className="h-4 w-4" />Соли таҳсилии нав</Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {years.map(year => {
                    const yrSems = sems.filter(s => s.academic_year_id === year.id);
                    const yrLessons = lessons.filter(l => yrSems.some(s => s.id === l.semester_id));
                    const yrExams   = exams.filter(e => yrSems.some(s => s.id === e.semester_id));
                    const todayIn   = yrSems.length && year.start_date && year.end_date
                      ? (() => { try { return isWithinInterval(today, { start: parseISO(year.start_date), end: parseISO(year.end_date) }); } catch { return false; } })()
                      : false;

                    return (
                      <div key={year.id} className="rounded-2xl overflow-hidden transition-all cursor-pointer"
                        style={{
                          border: year.is_current ? `1px solid ${AMBER}50` : "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                          boxShadow: year.is_current ? `0 0 0 1px ${AMBER}20, 0 4px 20px ${AMBER}08` : undefined,
                        }}
                        onClick={() => setSelectedYearId(year.id)}>
                        <div className="flex items-center gap-4 px-5 py-4">
                          <div className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ background: year.is_current ? AMBER + "20" : "hsl(var(--muted)/0.3)" }}>
                            {year.is_current
                              ? <Star className="h-5 w-5" style={{ color: AMBER }} />
                              : <CalendarDays className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <span className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>{year.name}</span>
                              {year.is_current && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: AMBER + "20", color: AMBER }}>ҶОРӢ</span>}
                              <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                                {fmt(year.start_date)} — {fmt(year.end_date)} · {yrSems.length} семестр · {[...new Set(yrLessons.map(l => l.subject_id))].length} фан · {yrExams.length} имтиҳон
                              </span>
                            </div>
                            {/* Compact timeline */}
                            <div className="relative h-5 rounded-md overflow-hidden" style={{ background: "hsl(var(--muted)/0.2)" }}>
                              {yrSems.map(sem => {
                                const l = pctBetween(sem.start_date, year.start_date, year.end_date);
                                const r = pctBetween(sem.end_date, year.start_date, year.end_date);
                                const col = SEM_COLOR[sem.type] ?? BLUE;
                                return (
                                  <div key={sem.id} className="absolute top-0 bottom-0 flex items-center justify-center text-[8px] font-bold"
                                    style={{ left: `${l}%`, width: `${r - l}%`, background: col + "35", borderLeft: `2px solid ${col}`, color: col }}>
                                    <span className="truncate px-0.5">{SEM_LABEL[sem.type]?.slice(0, 3)}</span>
                                  </div>
                                );
                              })}
                              {todayIn && (
                                <div className="absolute top-0 bottom-0 w-[2px]" style={{ left: `${pctBetween(today.toISOString(), year.start_date, year.end_date)}%`, background: ROSE }} />
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {!year.is_current && canWrite && (
                              <button onClick={e => { e.stopPropagation(); void setYearCurrent(year); }}
                                className="hidden sm:flex items-center gap-1 text-[11px] font-semibold px-2.5 h-7 rounded-lg"
                                style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}>
                                <Star className="h-3 w-3" />Ҷорӣ
                              </button>
                            )}
                            {canWrite && (
                              <button onClick={e => { e.stopPropagation(); openYearEdit(year); }}
                                className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))]">
                                <Pencil className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                              </button>
                            )}
                            <ArrowRight className="h-4 w-4" style={{ color: BLUE }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* LEVEL 2: YEAR WORKSPACE (semester tabs)                          */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {level !== "years" && selectedYear && (
            <motion.div key="year-ws" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5 w-full">
              {/* Year header */}
              <div className="rounded-2xl p-6 w-full" style={{
                background: "hsl(var(--card))",
                border: selectedYear.is_current ? `1px solid ${AMBER}40` : "1px solid hsl(var(--border))",
                boxShadow: selectedYear.is_current ? `0 0 0 1px ${AMBER}15, 0 4px 24px ${AMBER}08` : undefined,
              }}>
                <div className="flex items-start gap-6">
                  {/* Left: title + info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {selectedYear.is_current && <Star className="h-5 w-5" style={{ color: AMBER }} />}
                      <h2 className="text-[22px] font-black" style={{ color: "hsl(var(--foreground))" }}>{selectedYear.name}</h2>
                      {selectedYear.is_current && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: AMBER + "20", color: AMBER }}>ҶОРӢ</span>}
                    </div>
                    <p className="text-[12px] mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {fmt(selectedYear.start_date)} — {fmt(selectedYear.end_date)} · {yearSems.length} семестр
                    </p>
                    {/* Full-width timeline for each semester */}
                    <div className="space-y-2">
                      {yearSems.map(sem => (
                        <div key={sem.id}>
                          <TimelineBand sem={sem} yearStart={selectedYear.start_date} yearEnd={selectedYear.end_date} />
                        </div>
                      ))}
                      <div className="flex items-center gap-4 text-[10px] pt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <span>{fmtS(selectedYear.start_date)}</span>
                        <div className="flex items-center gap-3 flex-1 justify-center">
                          {[{c: BLUE, l: "R1"}, {c: VIOLET, l: "R2"}, {c: ROSE, l: "Имтиҳон"}, {c: ROSE, l: "Имрӯз (хати сурх)"}].map(({c, l}) => (
                            <span key={l} className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-sm" style={{background:c}} />{l}</span>
                          ))}
                        </div>
                        <span>{fmtS(selectedYear.end_date)}</span>
                      </div>
                    </div>
                  </div>
                  {/* Right: actions */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    {!selectedYear.is_current && canWrite && (
                      <button onClick={() => void setYearCurrent(selectedYear)}
                        className="flex items-center gap-1.5 px-4 h-9 rounded-xl text-[12px] font-semibold"
                        style={{ background: AMBER + "15", color: AMBER, border: `1px solid ${AMBER}30` }}>
                        <Star className="h-3.5 w-3.5" />Ҷорӣ кун
                      </button>
                    )}
                    {canWrite && (
                      <button onClick={() => openYearEdit(selectedYear)}
                        className="flex items-center gap-1.5 px-4 h-9 rounded-xl text-[12px] font-semibold hover:opacity-80"
                        style={{ background: "hsl(var(--muted)/0.4)", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                        <Pencil className="h-3.5 w-3.5" />Вироиш
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Semester tabs */}
              {yearSems.length === 0 ? (
                <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <BookOpen className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.2)" }} />
                  <p className="text-[13px] font-semibold mb-1" style={{ color: "hsl(var(--foreground))" }}>Семестр мавҷуд нест</p>
                  {canWrite && (
                    <Button size="sm" className="gap-1.5 rounded-xl mt-3" onClick={() => openSemCreate(selectedYear.id)}>
                      <Plus className="h-3.5 w-3.5" />Семестри нав
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {/* Semester selector */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {yearSems.map(sem => {
                      const col     = SEM_COLOR[sem.type] ?? BLUE;
                      const isActive = selectedSemId === sem.id;
                      return (
                        <button key={sem.id}
                          onClick={() => setSelectedSemId(sem.id)}
                          className="flex items-center gap-2 px-4 h-9 rounded-xl text-[13px] font-semibold transition-all"
                          style={isActive
                            ? { background: col, color: "#fff", boxShadow: `0 4px 12px ${col}40` }
                            : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: `1px solid ${sem.is_current ? col + "40" : "hsl(var(--border))"}` }}>
                          {sem.is_current && <span className="h-1.5 w-1.5 rounded-full" style={{ background: isActive ? "#fff" : col }} />}
                          {SEM_LABEL[sem.type]}
                        </button>
                      );
                    })}
                    {canWrite && (
                      <button onClick={() => openSemCreate(selectedYear.id)}
                        className="flex items-center gap-1 px-3 h-9 rounded-xl text-[12px] font-semibold transition-colors hover:bg-[hsl(var(--accent))]"
                        style={{ color: "hsl(var(--muted-foreground))", border: "1px dashed hsl(var(--border))" }}>
                        <Plus className="h-3.5 w-3.5" />Семестри нав
                      </button>
                    )}
                  </div>

                  {/* Semester workspace */}
                  {selectedSem ? (
                    <SemesterWorkspace
                      sem={selectedSem}
                      year={selectedYear}
                      subjects={subjects}
                      groups={groups}
                      teachers={teachers}
                      lessons={lessons}
                      exams={exams}
                      ratingPeriods={ratingPeriods}
                      onEdit={openSemEdit}
                      canWrite={canWrite}
                    />
                  ) : (
                    <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                      <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Семестрро интихоб кунед</p>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

      </div>

      {/* ══ DIALOG: Соли таҳсилӣ ══════════════════════════════════════════ */}
      <Dialog open={yOpen} onOpenChange={setYOpen}>
        <DialogContent className="max-w-md [&>button]:hidden">
          <DialogHeader style={{ background: "hsl(222 47% 10%)", margin: "-24px -24px 20px", padding: "18px 24px", borderRadius: "12px 12px 0 0" }}>
            <DialogTitle style={{ color: "#fff", fontSize: 15 }}>{yEditing ? "Вироиш" : "Соли таҳсилии нав"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-[12px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Ном *</Label>
              <Input placeholder="2025–2026" value={yForm.name} onChange={e => setYForm({ ...yForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-[12px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Аз *</Label>
                <Input type="date" value={yForm.start_date} onChange={e => setYForm({ ...yForm, start_date: e.target.value })} /></div>
              <div><Label className="text-[12px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>То *</Label>
                <Input type="date" value={yForm.end_date} onChange={e => setYForm({ ...yForm, end_date: e.target.value })} /></div>
            </div>
            <div className="flex items-center gap-2.5"><Switch checked={yForm.is_current} onCheckedChange={c => setYForm({ ...yForm, is_current: c })} />
              <Label style={{ color: "hsl(var(--foreground))" }}>Соли ҷорӣ</Label></div>
          </div>
          <DialogFooter><Button variant="outline" size="sm" onClick={() => setYOpen(false)}>Бекор</Button>
            <Button size="sm" onClick={saveYear}>Сабт кун</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ══ DIALOG: Семестр ════════════════════════════════════════════════ */}
      <Dialog open={sOpen} onOpenChange={setSOpen}>
        <DialogContent className="max-w-xl [&>button]:hidden">
          <DialogHeader style={{ background: "hsl(222 47% 10%)", margin: "-24px -24px 20px", padding: "18px 24px", borderRadius: "12px 12px 0 0" }}>
            <DialogTitle style={{ color: "#fff", fontSize: 15 }}>{sEditing ? "Вироиши семестр" : "Семестри нав"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-[12px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Соли таҳсилӣ *</Label>
                <Select value={sForm.academic_year_id} onValueChange={v => setSForm({ ...sForm, academic_year_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{years.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-[12px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Намуд *</Label>
                <Select value={sForm.type} onValueChange={v => setSForm({ ...sForm, type: v as SemesterType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SEMESTER_TYPES.map(s => <SelectItem key={s} value={s}>{labels.semesterType(s)}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
            {[
              { label: "Давраи семестр *", keys: ["start_date","end_date"] as const },
              { label: "R1 — Рейтинги 1",  keys: ["r1_start","r1_end"]   as const, col: BLUE   },
              { label: "R2 — Рейтинги 2",  keys: ["r2_start","r2_end"]   as const, col: VIOLET },
              { label: "Давраи имтиҳон",   keys: ["exam_start","exam_end"] as const, col: ROSE  },
            ].map(({ label, keys, col }) => (
              <div key={label}>
                <p className="text-[11px] font-semibold uppercase tracking-widest mb-2 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {col && <span className="h-2 w-2 rounded-sm" style={{ background: col }} />}{label}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-[11px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Аз</Label>
                    <Input type="date" value={(sForm as any)[keys[0]]} onChange={e => setSForm({ ...sForm, [keys[0]]: e.target.value })} /></div>
                  <div><Label className="text-[11px] mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>То</Label>
                    <Input type="date" value={(sForm as any)[keys[1]]} onChange={e => setSForm({ ...sForm, [keys[1]]: e.target.value })} /></div>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2.5 pt-1">
              <Switch checked={sForm.is_current} onCheckedChange={c => setSForm({ ...sForm, is_current: c })} />
              <Label style={{ color: "hsl(var(--foreground))" }}>Семестри ҷорӣ</Label>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" size="sm" onClick={() => setSOpen(false)}>Бекор</Button>
            <Button size="sm" onClick={saveSem}>Сабт кун</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
