/**
 * RectorRatingMonitoringPage — Executive Rating Monitoring Center
 * (/rector/rating-periods).
 *
 * Ректор БАРОИ КУШОДАН Ё БАСТАНИ ДАВРАИ РЕЙТИНГ МАСЪУЛ НЕСТ (rp_modify
 * RLS ба rector дастрас нест — танҳо super_admin/dean/vice_dean) — ин
 * саҳифа ҳеҷ амали навишт надорад (на Create, на Edit, на Delete, на
 * Open/Close, на Publish). Вазифаи воқеии Ректор дар ин ҷо назорати
 * вазъи умумидонишгоҳии пуршавии рейтингҳост.
 *
 * Ҳамаи маълумот аз useRatingPeriodsData() гирифта мешавад — ҳамон
 * hook-е, ки CRUD-и Декан/Муовини декан/Super Admin (RatingPeriodsPage)
 * истифода мебарад. Ҳеҷ query такрор нашудааст.
 */
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  TrendingUp, AlertTriangle, Clock, CheckCircle2, Users, BookOpen,
  Building2, Layers, Search, Download, Printer, ChevronRight, ChevronLeft,
  GraduationCap, UserX, Inbox, RefreshCw,
} from "lucide-react";
import { useRatingPeriodsData, fmtDate, daysBetween, type Period, type ClassStat } from "@/pages/ratingPeriods/useRatingPeriodsData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const PRIMARY = "hsl(243 75% 59%)";
const STATUS_LABEL: Record<string, string> = { draft: "Лоиҳа", active: "Фаъол", closed: "Пӯшида", archived: "Бойгонӣ" };
const STATUS_TONE: Record<string, { bg: string; color: string }> = {
  draft:    { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  active:   { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  closed:   { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  archived: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};
const pctTone = (pct: number, hasData = true): { bg: string; color: string } =>
  !hasData ? STATUS_TONE.archived : pct >= 85 ? STATUS_TONE.active : pct >= 50 ? STATUS_TONE.draft : { bg: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 45%)" };

type Tab = "overview" | "structure" | "incomplete" | "teachers" | "students";

interface RollupRow { id: string; label: string; expected: number; filled: number; classCount: number; pct: number }
function rollup(classes: ClassStat[], keyFn: (c: ClassStat) => { id: string; label: string } | null): RollupRow[] {
  const m = new Map<string, RollupRow>();
  for (const c of classes) {
    const k = keyFn(c);
    if (!k || !k.id) continue;
    const cur = m.get(k.id) ?? { id: k.id, label: k.label, expected: 0, filled: 0, classCount: 0, pct: 0 };
    cur.expected += c.expected; cur.filled += c.filled; cur.classCount += 1;
    m.set(k.id, cur);
  }
  return [...m.values()].map(r => ({ ...r, pct: r.expected > 0 ? Math.round((r.filled / r.expected) * 100) : 0 })).sort((a, b) => a.pct - b.pct);
}

export default function RectorRatingMonitoringPage() {
  const { periods, statsByPeriod, isOverdue, isLoading } = useRatingPeriodsData();

  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [facultyFilter, setFacultyFilter] = useState<string>("all");

  /* Давраи стандартӣ — аввалин фаъол, вагарна навтарин умуман */
  const defaultPeriod = useMemo(() => periods.find(p => p.status === "active") ?? periods[0] ?? null, [periods]);
  const activePeriod: Period | null = useMemo(() => periods.find(p => p.id === selectedPeriodId) ?? defaultPeriod, [periods, selectedPeriodId, defaultPeriod]);
  const stat = activePeriod ? statsByPeriod.get(activePeriod.id) : undefined;
  const classes = useMemo(() => stat?.classes ?? [], [stat]);

  /* ── Драм-даун: Faculty → Department → Subject → Teacher/Group ── */
  const [drillFaculty, setDrillFaculty] = useState<string | null>(null);
  const [drillDept, setDrillDept] = useState<string | null>(null);
  const [drillSubject, setDrillSubject] = useState<string | null>(null);

  const facultyOptions = useMemo(() => rollup(classes, c => ({ id: c.facultyId ?? "unknown", label: c.facultyName })), [classes]);
  const filteredByFacultyFilter = useMemo(() => facultyFilter === "all" ? classes : classes.filter(c => (c.facultyId ?? "unknown") === facultyFilter), [classes, facultyFilter]);

  const searchedClasses = useMemo(() => {
    if (!search.trim()) return filteredByFacultyFilter;
    const q = search.trim().toLowerCase();
    return filteredByFacultyFilter.filter(c =>
      `${c.subjectName} ${c.subjectCode} ${c.groupName} ${c.teacherName} ${c.facultyName} ${c.departmentName}`.toLowerCase().includes(q));
  }, [filteredByFacultyFilter, search]);

  /* ── Умумидонишгоҳӣ: рӯйхати нопурраҳо, омӯзгорони боқимонда, донишҷӯёни нопурра ── */
  const incompleteClasses = useMemo(() => searchedClasses.filter(c => c.expected > 0 && c.filled < c.expected).sort((a, b) => a.pct - b.pct), [searchedClasses]);

  const teachersPending = useMemo(() => {
    const m = new Map<string, { id: string; name: string; classCount: number; missingStudents: number; subjects: Set<string> }>();
    for (const c of incompleteClasses) {
      const cur = m.get(c.teacherId) ?? { id: c.teacherId, name: c.teacherName, classCount: 0, missingStudents: 0, subjects: new Set<string>() };
      cur.classCount += 1; cur.missingStudents += c.missing; cur.subjects.add(c.subjectName);
      m.set(c.teacherId, cur);
    }
    return [...m.values()].sort((a, b) => b.missingStudents - a.missingStudents);
  }, [incompleteClasses]);

  const studentsWithGaps = useMemo(() => {
    const rows: { studentId: string; name: string; idNumber: string; groupName: string; subjectName: string; teacherName: string; facultyName: string }[] = [];
    for (const c of incompleteClasses) {
      for (const s of c.missingStudents) {
        rows.push({ studentId: s.id, name: s.name, idNumber: s.idNumber, groupName: c.groupName, subjectName: c.subjectName, teacherName: c.teacherName, facultyName: c.facultyName });
      }
    }
    return rows;
  }, [incompleteClasses]);

  /* ── KPI умумидонишгоҳӣ барои давраи интихобшуда ── */
  const kpi = useMemo(() => ({
    totalExpected: stat?.totalExpected ?? 0,
    totalFilled: stat?.totalFilled ?? 0,
    fillRate: stat?.fillRate ?? 0,
    classCount: stat?.classCount ?? 0,
    incompleteCount: incompleteClasses.length,
    teachersPendingCount: teachersPending.length,
    studentsGapCount: new Set(studentsWithGaps.map(s => s.studentId)).size,
    overduePeriods: periods.filter(p => isOverdue(p)).length,
  }), [stat, incompleteClasses, teachersPending, studentsWithGaps, periods, isOverdue]);

  const exportExcel = (rows: Record<string, unknown>[], filename: string, sheet: string) => {
    if (rows.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheet);
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const TABS: { id: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "overview", label: "Умумӣ", icon: TrendingUp },
    { id: "structure", label: "Сохтор", icon: Layers },
    { id: "incomplete", label: "Нопурраҳо", icon: AlertTriangle, badge: incompleteClasses.length || undefined },
    { id: "teachers", label: "Омӯзгорон", icon: GraduationCap, badge: teachersPending.length || undefined },
    { id: "students", label: "Донишҷӯён", icon: UserX, badge: kpi.studentsGapCount || undefined },
  ];

  /* ══════════════════════════════ ЮКЛОДИНГ / SKELETON ══════════════════════════════ */
  if (isLoading) {
    return (
      <div className="p-6 space-y-5 max-w-7xl mx-auto animate-in fade-in duration-500">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <Skeleton className="h-9 w-96 rounded-lg" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  /* ══════════════════════════════ EMPTY STATE — ягон давра умуман нест ══════════════════════════════ */
  if (periods.length === 0) {
    return (
      <div className="p-6 max-w-7xl mx-auto animate-in fade-in duration-500">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Академӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <TrendingUp className="h-5 w-5" style={{ color: PRIMARY }} />Назорати давраҳои рейтинг
          </h1>
        </div>
        <div className="mt-6 rounded-2xl py-20 flex flex-col items-center gap-3 text-center" style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted)/0.5)" }}>
            <Inbox className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳанӯз ягон давраи рейтинг эҷод нашудааст</p>
          <p className="text-[12.5px] max-w-md" style={{ color: "hsl(var(--muted-foreground))" }}>
            Кушодани давраи рейтинг дар ихтиёри Декан ё Муовини декан аст. Ҳамин ки давраи аввал фаъол шавад, назорати умумидонишгоҳӣ дар ин саҳифа пайдо мешавад.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto animate-in fade-in duration-500">
      {/* ── Сарлавҳа ── */}
      <div className="no-print flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Академӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <TrendingUp className="h-5 w-5" style={{ color: PRIMARY }} />Назорати давраҳои рейтинг
          </h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
            Executive Rating Monitoring Center — назорати умумидонишгоҳии пуршавии рейтингҳо. Кушодан/бастани давра дар ихтиёри Декан/Муовини декан аст.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <Printer className="h-3.5 w-3.5" />Чоп
          </button>
        </div>
      </div>

      {/* ── Timeline ── */}
      <div className="no-print rounded-2xl p-4 overflow-x-auto" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Timeline-и давраҳои рейтингӣ</p>
        <div className="flex items-stretch gap-2 min-w-max">
          {[...periods].sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "")).map(p => {
            const tone = STATUS_TONE[p.status] ?? STATUS_TONE.draft;
            const overdue = isOverdue(p);
            const active = activePeriod?.id === p.id;
            return (
              <button key={p.id} onClick={() => { setSelectedPeriodId(p.id); setDrillFaculty(null); setDrillDept(null); setDrillSubject(null); }}
                className="flex-shrink-0 flex flex-col gap-1 px-3.5 py-2.5 rounded-xl text-left transition-all"
                style={{ background: active ? tone.bg : "hsl(var(--muted)/0.3)", border: `1.5px solid ${active ? tone.color + "60" : "hsl(var(--border))"}`, minWidth: 148 }}>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{p.semester?.academic_year?.name} · {p.kind}</span>
                  {overdue && <AlertTriangle className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(0 84% 45%)" }} />}
                </div>
                <span className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{p.semester?.type} · {fmtDate(p.start_date)}—{fmtDate(p.end_date)}</span>
                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md w-fit" style={{ background: tone.bg, color: tone.color }}>{STATUS_LABEL[p.status]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!activePeriod ? null : (
        <>
          {isOverdue(activePeriod) && (
            <div className="no-print p-4 rounded-xl flex items-center gap-3" style={{ background: "hsl(0 84% 52% / 0.08)", border: "1px solid hsl(0 84% 52% / 0.2)" }}>
              <AlertTriangle className="h-5 w-5 flex-shrink-0" style={{ color: "hsl(0 84% 45%)" }} />
              <p className="text-[13px] font-medium" style={{ color: "hsl(0 84% 40%)" }}>
                Давраи «{activePeriod.semester?.academic_year?.name} — {activePeriod.kind}» {Math.abs(daysBetween(new Date(activePeriod.end_date!), new Date()))} рӯз аз мӯҳлат гузаштааст, вале то ҳол {STATUS_LABEL[activePeriod.status]}.
              </p>
            </div>
          )}

          {/* ── KPI умумидонишгоҳӣ ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: BookOpen, label: "Фан × гурӯҳ (умумидонишгоҳӣ)", value: kpi.classCount, color: PRIMARY, bg: PRIMARY + "18" },
              { icon: TrendingUp, label: "Сатҳи пуршавии умумӣ", value: `${kpi.fillRate.toFixed(0)}%`, color: kpi.fillRate >= 75 ? "hsl(160 84% 39%)" : kpi.fillRate >= 40 ? "hsl(38 92% 44%)" : "hsl(0 84% 50%)", bg: "hsl(160 84% 39% / 0.1)" },
              { icon: GraduationCap, label: "Омӯзгорони боқимонда", value: kpi.teachersPendingCount, color: "hsl(38 92% 40%)", bg: "hsl(38 92% 44% / 0.1)" },
              { icon: UserX, label: "Донишҷӯёни нопурра", value: kpi.studentsGapCount, color: "hsl(0 84% 50%)", bg: "hsl(0 84% 52% / 0.1)" },
            ].map((k, i) => (
              <div key={i} className="flex items-center gap-2.5 rounded-xl px-3 py-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: k.bg }}>
                  <k.icon className="h-4 w-4" style={{ color: k.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[16px] font-black leading-none" style={{ color: k.color }}>{k.value}</p>
                  <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{k.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Tabs + Filters ── */}
          <div className="no-print flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1 p-1 rounded-2xl" style={{ background: "hsl(var(--muted)/0.6)", border: "1px solid hsl(var(--border))" }}>
              {TABS.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition-all"
                  style={tab === t.id ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
                  <t.icon className="h-3.5 w-3.5" />{t.label}{t.badge != null && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "hsl(0 84% 52% / 0.15)", color: "hsl(0 84% 45%)" }}>{t.badge}</span>}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ: фан, гурӯҳ, омӯзгор..."
                className="h-9 pl-9 pr-3 w-64 rounded-xl text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
            <Select value={facultyFilter} onValueChange={setFacultyFilter}>
              <SelectTrigger className="h-9 rounded-xl text-[12px] w-[220px]"><SelectValue placeholder="Ҳама факултетҳо" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама факултетҳо</SelectItem>
                {facultyOptions.map(f => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {classes.length === 0 ? (
            <div className="rounded-2xl py-16 flex flex-col items-center gap-3 text-center" style={{ border: "1.5px dashed hsl(var(--border))" }}>
              <RefreshCw className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Барои ин семестр дар teacher_loads ягон фан/гурӯҳ сабт нашудааст</p>
              <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Назорати пуршавӣ пас аз таъини сарбории омӯзгорон дастрас мешавад</p>
            </div>
          ) : (
            <>
              {tab === "overview" && <OverviewTab classes={searchedClasses} />}
              {tab === "structure" && (
                <StructureTab classes={searchedClasses}
                  drillFaculty={drillFaculty} drillDept={drillDept} drillSubject={drillSubject}
                  setDrillFaculty={setDrillFaculty} setDrillDept={setDrillDept} setDrillSubject={setDrillSubject} />
              )}
              {tab === "incomplete" && (
                <IncompleteTab classes={incompleteClasses} onExport={() => exportExcel(incompleteClasses.map(c => ({
                  "Факултет": c.facultyName, "Кафедра": c.departmentName, "Фан": c.subjectName, "Рамз": c.subjectCode,
                  "Гурӯҳ": c.groupName, "Курс": c.course, "Омӯзгор": c.teacherName,
                  "Интизорӣ": c.expected, "Сабтшуда": c.filled, "Норасида": c.missing, "Фоиз": c.pct,
                }))
, "Нопурраҳо", "Нопурраҳо")} />
              )}
              {tab === "teachers" && (
                <TeachersTab rows={teachersPending} onExport={() => exportExcel(teachersPending.map(t => ({
                  "Омӯзгор": t.name, "Фанҳо": [...t.subjects].join(", "), "Синфҳои нопурра": t.classCount, "Донишҷӯёни норасида": t.missingStudents,
                }))
, "Омӯзгорони_боқимонда", "Омӯзгорон")} />
              )}
              {tab === "students" && (
                <StudentsTab rows={studentsWithGaps} onExport={() => exportExcel(studentsWithGaps.map(s => ({
                  "Донишҷӯ": s.name, "ID": s.idNumber, "Гурӯҳ": s.groupName, "Факултет": s.facultyName, "Фан": s.subjectName, "Омӯзгор": s.teacherName,
                }))
, "Донишчуёни_нопурра", "Донишҷӯён")} />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════ ОВЕРВЬЮ ══ */
function OverviewTab({ classes }: { classes: ClassStat[] }) {
  const byFaculty = useMemo(() => rollup(classes, c => ({ id: c.facultyId ?? "unknown", label: c.facultyName })), [classes]);
  const byCourse = useMemo(() => rollup(classes, c => ({ id: String(c.course), label: `Курси ${c.course}` })).sort((a, b) => a.label.localeCompare(b.label)), [classes]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ComparisonPanel title="Муқоисаи факултетҳо" icon={Building2} rows={byFaculty} />
      <ComparisonPanel title="Муқоисаи курсҳо" icon={Layers} rows={byCourse} />
    </div>
  );
}

function ComparisonPanel({ title, icon: Icon, rows }: { title: string; icon: React.ElementType; rows: RollupRow[] }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
        <Icon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</p>
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
      ) : (
        <div className="p-3 space-y-2.5">
          {rows.map(r => {
            const tone = pctTone(r.pct, r.expected > 0);
            return (
              <div key={r.id} className="px-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.label}</span>
                  <span className="text-[11.5px] font-black flex-shrink-0" style={{ color: tone.color }}>{r.expected > 0 ? `${r.pct}%` : "—"}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full" style={{ width: `${r.pct}%`, background: tone.color }} />
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{r.filled} / {r.expected} · {r.classCount} фан×гурӯҳ</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════ САХТОР / DRILL-DOWN ══ */
function StructureTab({ classes, drillFaculty, drillDept, drillSubject, setDrillFaculty, setDrillDept, setDrillSubject }: {
  classes: ClassStat[]; drillFaculty: string | null; drillDept: string | null; drillSubject: string | null;
  setDrillFaculty: (v: string | null) => void; setDrillDept: (v: string | null) => void; setDrillSubject: (v: string | null) => void;
}) {
  const facultyName = classes.find(c => (c.facultyId ?? "unknown") === drillFaculty)?.facultyName;
  const deptName = classes.find(c => (c.departmentId ?? "unknown") === drillDept)?.departmentName;
  const subjectName = classes.find(c => c.subjectId === drillSubject)?.subjectName;

  if (drillSubject) {
    const rows = classes.filter(c => c.subjectId === drillSubject);
    return (
      <div className="space-y-3">
        <Breadcrumb items={[
          { label: "Факултетҳо", onClick: () => { setDrillFaculty(null); setDrillDept(null); setDrillSubject(null); } },
          { label: facultyName ?? "—", onClick: () => { setDrillDept(null); setDrillSubject(null); } },
          { label: deptName ?? "—", onClick: () => setDrillSubject(null) },
          { label: subjectName ?? "—" },
        ]} />
        <ClassTable rows={rows} showSubject={false} />
      </div>
    );
  }
  if (drillDept) {
    const rows = rollup(classes.filter(c => (c.departmentId ?? "unknown") === drillDept), c => ({ id: c.subjectId, label: c.subjectName }));
    return (
      <div className="space-y-3">
        <Breadcrumb items={[
          { label: "Факултетҳо", onClick: () => { setDrillFaculty(null); setDrillDept(null); } },
          { label: facultyName ?? "—", onClick: () => setDrillDept(null) },
          { label: deptName ?? "—" },
        ]} />
        <RollupTable rows={rows} icon={BookOpen} label="Фан" onOpen={id => setDrillSubject(id)} />
      </div>
    );
  }
  if (drillFaculty) {
    const rows = rollup(classes.filter(c => (c.facultyId ?? "unknown") === drillFaculty), c => ({ id: c.departmentId ?? "unknown", label: c.departmentName }));
    return (
      <div className="space-y-3">
        <Breadcrumb items={[{ label: "Факултетҳо", onClick: () => setDrillFaculty(null) }, { label: facultyName ?? "—" }]} />
        <RollupTable rows={rows} icon={Layers} label="Кафедра" onOpen={id => setDrillDept(id)} />
      </div>
    );
  }
  const rows = rollup(classes, c => ({ id: c.facultyId ?? "unknown", label: c.facultyName }));
  return <RollupTable rows={rows} icon={Building2} label="Факултет" onOpen={id => setDrillFaculty(id)} />;
}

function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="flex items-center gap-1.5 text-[12px] flex-wrap">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />}
          {it.onClick ? (
            <button onClick={it.onClick} className="font-semibold hover:underline" style={{ color: PRIMARY }}>{it.label}</button>
          ) : (
            <span className="font-bold" style={{ color: "hsl(var(--foreground))" }}>{it.label}</span>
          )}
        </span>
      ))}
    </div>
  );
}

function RollupTable({ rows, icon: Icon, label, onOpen }: { rows: RollupRow[]; icon: React.ElementType; label: string; onOpen: (id: string) => void }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      {rows.length === 0 ? (
        <p className="py-14 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
      ) : rows.map((r, idx) => {
        const tone = pctTone(r.pct, r.expected > 0);
        return (
          <div key={r.id} onClick={() => onOpen(r.id)}
            className="flex items-center gap-4 px-5 py-3.5 cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
            style={{ borderTop: idx > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
            <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: PRIMARY + "18" }}>
              <Icon className="h-4 w-4" style={{ color: PRIMARY }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.label}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.classCount} фан×гурӯҳ · {r.filled} / {r.expected} сабт</p>
            </div>
            <span className="text-[13px] font-black flex-shrink-0 px-2.5 py-1 rounded-lg" style={{ background: tone.bg, color: tone.color }}>{r.expected > 0 ? `${r.pct}%` : "—"}</span>
            <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
        );
      })}
    </div>
  );
}

function ClassTable({ rows, showSubject = true }: { rows: ClassStat[]; showSubject?: boolean }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      {rows.length === 0 ? (
        <p className="py-14 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                {[...(showSubject ? ["Фан"] : []), "Гурӯҳ", "Курс", "Омӯзгор", "Интизорӣ", "Сабтшуда", "Сатҳи пуршавӣ"].map((h, i) => (
                  <th key={i} className={`text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4 ${h === "Интизорӣ" || h === "Сабтшуда" || h === "Сатҳи пуршавӣ" || h === "Курс" ? "text-center" : "text-left"}`} style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(c => {
                const tone = pctTone(c.pct, c.expected > 0);
                return (
                  <tr key={c.key} className="transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
                    {showSubject && (
                      <td className="px-4 py-2.5">
                        <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.subjectName}</p>
                        <p className="text-[9.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{c.subjectCode}</p>
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{c.groupName}</td>
                    <td className="px-4 py-2.5 text-[12px] text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{c.course || "—"}</td>
                    <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{c.teacherName}</td>
                    <td className="px-4 py-2.5 text-[12px] text-center font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.expected}</td>
                    <td className="px-4 py-2.5 text-[12px] text-center font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.filled}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="inline-block text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: tone.bg, color: tone.color }}>{c.expected === 0 ? "—" : `${c.pct}%`}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════ НОПУРРАҲО ══ */
function IncompleteTab({ classes, onExport }: { classes: ClassStat[]; onExport: () => void }) {
  return (
    <div className="space-y-3">
      <div className="no-print flex items-center justify-between">
        <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{classes.length} синф (фан×гурӯҳ) бо натиҷаи нопурра</p>
        <button onClick={onExport} disabled={classes.length === 0} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-40" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
          <Download className="h-3.5 w-3.5" />Excel
        </button>
      </div>
      <ClassTable rows={classes} />
    </div>
  );
}

/* ══════════════════════════════════════════════════════ ОМӮЗГОРОН ══ */
function TeachersTab({ rows, onExport }: { rows: { id: string; name: string; classCount: number; missingStudents: number; subjects: Set<string> }[]; onExport: () => void }) {
  return (
    <div className="space-y-3">
      <div className="no-print flex items-center justify-between">
        <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{rows.length} омӯзгор бо рейтинги пуркарданашуда</p>
        <button onClick={onExport} disabled={rows.length === 0} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-40" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
          <Download className="h-3.5 w-3.5" />Excel
        </button>
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        {rows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-2">
            <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(160 84% 40%)" }} />
            <p className="text-[12.5px] font-semibold" style={{ color: "hsl(160 84% 34%)" }}>Ҳамаи омӯзгорон рейтингро пур кардаанд</p>
          </div>
        ) : rows.map((t, idx) => (
          <div key={t.id} className="flex items-center gap-4 px-5 py-3.5" style={{ borderTop: idx > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
            <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(38 92% 44% / 0.12)" }}>
              <GraduationCap className="h-4 w-4" style={{ color: "hsl(38 92% 40%)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t.name}</p>
              <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{[...t.subjects].join(", ")}</p>
            </div>
            <div className="flex-shrink-0 text-right">
              <p className="text-[13px] font-black" style={{ color: "hsl(0 84% 45%)" }}>{t.missingStudents} донишҷӯ</p>
              <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t.classCount} синф</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════ ДОНИШҶӮЁН ══ */
function StudentsTab({ rows, onExport }: { rows: { studentId: string; name: string; idNumber: string; groupName: string; subjectName: string; teacherName: string; facultyName: string }[]; onExport: () => void }) {
  const uniqueStudents = useMemo(() => new Set(rows.map(r => r.studentId)).size, [rows]);
  const shown = rows.slice(0, 300);
  return (
    <div className="space-y-3">
      <div className="no-print flex items-center justify-between">
        <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          {uniqueStudents} донишҷӯ · {rows.length} баҳои норасида {rows.length > shown.length && `(${shown.length} аввалин нишон дода шуд, барои пурра Excel гиред)`}
        </p>
        <button onClick={onExport} disabled={rows.length === 0} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-40" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
          <Download className="h-3.5 w-3.5" />Excel
        </button>
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        {shown.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-2">
            <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(160 84% 40%)" }} />
            <p className="text-[12.5px] font-semibold" style={{ color: "hsl(160 84% 34%)" }}>Баҳои норасида нест</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                  {["Донишҷӯ", "ID", "Гурӯҳ", "Факултет", "Фан", "Омӯзгор"].map((h, i) => (
                    <th key={i} className="text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4 text-left" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((s, i) => (
                  <tr key={`${s.studentId}-${s.subjectName}-${i}`} className="transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
                    <td className="px-4 py-2.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.name}</td>
                    <td className="px-4 py-2.5 text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{s.idNumber}</td>
                    <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{s.groupName}</td>
                    <td className="px-4 py-2.5 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.facultyName}</td>
                    <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{s.subjectName}</td>
                    <td className="px-4 py-2.5 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.teacherName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
