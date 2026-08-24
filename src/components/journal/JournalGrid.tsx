// Shared Journal Grid — extracted from TeacherJournalPage to standardize the
// look & behavior across teacher (edit) and curator/HOD/registrar (view).
import { useMemo, useRef, KeyboardEvent } from "react";
import { format } from "date-fns";
import {
  ChevronLeft, ChevronRight, MessageSquare, Lock, Save, Loader2, Calendar, Eye,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, initials } from "@/lib/utils";
import { Database } from "@/integrations/supabase/types";

export type AttStatus = Database["public"]["Enums"]["attendance_status"];

export const STATUS_META: Record<AttStatus, { label: string; color: string; bg: string }> = {
  present: { label: "Ҳозир", color: "hsl(142 71% 38%)", bg: "hsl(142 71% 38% / 0.12)" },
  absent:  { label: "Ғоиб",  color: "hsl(0 84% 45%)",   bg: "hsl(0 84% 55% / 0.12)" },
  late:    { label: "Дер",   color: "hsl(38 92% 36%)",  bg: "hsl(38 92% 44% / 0.14)" },
  excused: { label: "Узр",   color: "hsl(217 91% 45%)", bg: "hsl(217 91% 55% / 0.12)" },
};

const MONTHS_TG = ["Январ", "Феврал", "Март", "Апрел", "Май", "Июн", "Июл", "Август", "Сентябр", "Октябр", "Ноябр", "Декабр"];
const WEEKDAY_TG = ["Якшанбе", "Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе"];
const formatMonthTg = (d: Date) => `${MONTHS_TG[d.getMonth()]} ${d.getFullYear()}`;
const formatWeekdayTg = (d: Date) => WEEKDAY_TG[d.getDay()];

const STATUS_CYCLE: (AttStatus | null)[] = [null, "present", "absent", "late", "excused"];

export interface JournalStudent {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  student_id_number?: string | null;
  avatar_url?: string | null;
}

export interface JournalSelectOption { value: string; label: string }

export interface JournalGridProps {
  mode: "edit" | "view";
  monthDate: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;

  /** First selector (e.g. teacher load, teacher) */
  primarySelect?: {
    value: string; onChange: (v: string) => void; placeholder: string; options: JournalSelectOption[];
  };
  /** Optional second selector (e.g. teacher load when primary is teacher) */
  secondarySelect?: {
    value: string; onChange: (v: string) => void; placeholder: string; options: JournalSelectOption[]; disabled?: boolean;
  };

  students: JournalStudent[];
  lessonDates: Date[];
  attendance: Record<string, AttStatus>;
  comments?: Record<string, string>;
  topics: Record<string, string>;

  /** Edit-only handlers */
  onCycleCell?: (studentId: string, date: string) => void;
  onSetCell?: (studentId: string, date: string, status: AttStatus | null) => void;
  onTopicChange?: (date: string, value: string) => void;
  onCommentChange?: (studentId: string, date: string, value: string) => void;
  onSave?: () => void;
  isSaving?: boolean;

  /** Visual */
  loading?: boolean;
  emptyHint?: string;
  badgeLabel?: string;
}

const isTodayKey = (d: string) => d === format(new Date(), "yyyy-MM-dd");

export function JournalGrid({
  mode, monthDate, onPrevMonth, onNextMonth,
  primarySelect, secondarySelect,
  students, lessonDates, attendance, comments = {}, topics,
  onCycleCell, onSetCell, onTopicChange, onCommentChange, onSave, isSaving,
  loading, emptyHint, badgeLabel,
}: JournalGridProps) {
  const dateKeys = lessonDates.map((d) => format(d, "yyyy-MM-dd"));
  const commentRef = useRef<HTMLTextAreaElement>(null);

  /* per-row pct + global stats */
  const stats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; e: number; pct: number }> = {};
    students.forEach((s) => {
      let p = 0, a = 0, l = 0, ex = 0;
      dateKeys.forEach((d) => {
        const v = attendance[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") ex++;
      });
      const total = p + a + l + ex;
      out[s.id] = { p, a, l, e: ex, pct: total ? Math.round(((p + l + ex) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, attendance]);

  const globalStats = useMemo(() => {
    let p = 0, a = 0, l = 0, total = 0;
    Object.values(attendance).forEach((v) => {
      if (v === "present") p++;
      else if (v === "absent") a++;
      else if (v === "late") l++;
      total++;
    });
    if (!total) return { p: 0, a: 0, l: 0 };
    return {
      p: Math.round((p / total) * 100),
      a: Math.round((a / total) * 100),
      l: Math.round((l / total) * 100),
    };
  }, [attendance]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (mode !== "edit" || !onSetCell) return;
    const map: Record<string, AttStatus> = { p: "present", h: "present", a: "absent", g: "absent", l: "late", d: "late", e: "excused", u: "excused" };
    const k = e.key.toLowerCase();
    if (map[k]) e.preventDefault();
  };

  return (
    <div className="space-y-6" onKeyDown={onKey} tabIndex={0} style={{ outline: "none" }}>
      {/* ── Filter Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-card border rounded-full p-1 shadow-sm">
            <button onClick={onPrevMonth} className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground" aria-label="Prev month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center h-8 px-4 rounded-full bg-foreground text-background shadow-sm">
              <Calendar className="w-4 h-4 mr-2 opacity-70" />
              <span className="text-xs font-bold tabular-nums">{formatMonthTg(monthDate)}</span>
            </div>
            <button onClick={onNextMonth} className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground" aria-label="Next month">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {primarySelect && (
            <Select value={primarySelect.value} onValueChange={primarySelect.onChange}>
              <SelectTrigger className="h-10 px-4 rounded-full bg-card text-xs font-bold min-w-[220px]">
                <SelectValue placeholder={primarySelect.placeholder} />
              </SelectTrigger>
              <SelectContent>
                {primarySelect.options.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {secondarySelect && (
            <Select value={secondarySelect.value} onValueChange={secondarySelect.onChange} disabled={secondarySelect.disabled}>
              <SelectTrigger className="h-10 px-4 rounded-full bg-card text-xs font-bold min-w-[220px]">
                <SelectValue placeholder={secondarySelect.placeholder} />
              </SelectTrigger>
              <SelectContent>
                {secondarySelect.options.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-4 flex-wrap">
            <Legend dot="bg-emerald-500" label={`Ҳозир ${globalStats.p}%`} />
            <Legend dot="bg-amber-400" label={`Дер ${globalStats.l}%`} />
            <Legend dot="bg-rose-500" label={`Ғоиб ${globalStats.a}%`} />
          </div>

          {mode === "edit" && onSave ? (
            <button
              onClick={onSave}
              disabled={isSaving}
              className="flex items-center gap-2 h-10 px-6 rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span className="text-xs font-bold uppercase tracking-wider">Захира</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-muted px-3 py-1.5 rounded-full border">
              <Eye className="w-3 h-3 text-muted-foreground" />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                {badgeLabel ?? "Танҳо тамошо"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-muted-foreground text-sm font-bold">Боргузорӣ...</div>
        ) : students.length === 0 || lessonDates.length === 0 ? (
          <div className="p-20 text-center text-muted-foreground text-sm font-bold">
            {emptyHint ?? "Маълумот ёфт нашуд"}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-muted/40">
                  <th className="sticky left-0 z-40 bg-muted/60 border-b border-r p-4 text-center w-12">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">№</span>
                  </th>
                  <th className="sticky left-12 z-40 bg-muted/60 border-b border-r p-4 text-left min-w-[260px]">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Донишҷӯ ({students.length})</span>
                  </th>
                  {lessonDates.map((date) => {
                    const k = format(date, "yyyy-MM-dd");
                    const today = isTodayKey(k);
                    return (
                      <th key={k} className={cn("border-b border-r p-3 min-w-[140px] text-center", today && "bg-primary/5")}>
                        <p className={cn("text-xs font-bold", today ? "text-primary" : "text-foreground")}>{format(date, "d")} {MONTHS_TG[date.getMonth()].slice(0, 3)}</p>
                        <p className="text-[10px] text-muted-foreground font-medium">{formatWeekdayTg(date)}</p>
                        <div className="mt-2">
                          {mode === "edit" && today && onTopicChange ? (
                            <textarea
                              placeholder="Мавзӯъ..."
                              className="w-full text-[10px] font-medium bg-background border rounded p-1.5 outline-none focus:ring-2 focus:ring-primary/20 resize-none h-12"
                              value={topics[k] || ""}
                              onChange={(e) => onTopicChange(k, e.target.value)}
                            />
                          ) : (
                            <div className="flex items-center justify-center gap-1 opacity-70">
                              <p className="text-[9px] text-muted-foreground italic line-clamp-1">
                                {topics[k] || "—"}
                              </p>
                              {mode === "view" && <Lock className="w-2.5 h-2.5 text-muted-foreground" />}
                            </div>
                          )}
                        </div>
                      </th>
                    );
                  })}
                  <th className="sticky right-0 z-40 bg-muted/60 border-b border-l p-4 text-center min-w-[80px]">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">%</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {students.map((student, idx) => (
                  <tr key={student.id} className="hover:bg-muted/30 transition-colors">
                    <td className="sticky left-0 z-30 bg-card border-b border-r p-3 text-center">
                      <span className="text-[11px] font-bold text-muted-foreground tabular-nums">{idx + 1}</span>
                    </td>
                    <td className="sticky left-12 z-30 bg-card border-b border-r p-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8 rounded-lg">
                          <AvatarImage src={student.avatar_url ?? undefined} />
                          <AvatarFallback className="bg-muted text-muted-foreground text-xs font-bold">
                            {initials(student.first_name, student.last_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{student.last_name} {student.first_name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">{student.student_id_number ?? "—"}</p>
                        </div>
                      </div>
                    </td>

                    {dateKeys.map((date) => {
                      const key = `${student.id}|${date}`;
                      const status = attendance[key];
                      const note = comments[key];
                      const meta = status ? STATUS_META[status] : null;
                      const editable = mode === "edit" && isTodayKey(date);
                      return (
                        <td key={date} className="border-b border-r p-0 relative group/cell">
                          <div
                            className={cn(
                              "w-full h-16 flex flex-col items-center justify-center gap-1 transition-all",
                              editable ? "cursor-pointer" : "cursor-default",
                            )}
                            onClick={() => editable && onCycleCell?.(student.id, date)}
                          >
                            {meta ? (
                              <div className="px-2 py-1 rounded-md text-[11px] font-bold" style={{ color: meta.color, backgroundColor: meta.bg }}>
                                {meta.label}
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                            {note && (
                              <p className="text-[9px] text-muted-foreground font-medium px-2 truncate max-w-full italic">
                                "{note}"
                              </p>
                            )}
                            {editable && onCommentChange && (
                              <Popover>
                                <PopoverTrigger asChild>
                                  <button
                                    className={cn(
                                      "absolute top-1 right-1 p-1 rounded hover:bg-muted text-muted-foreground transition-all",
                                      note ? "opacity-100" : "opacity-0 group-hover/cell:opacity-100",
                                    )}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent className="p-3 w-64">
                                  <textarea
                                    ref={commentRef}
                                    className="w-full h-20 p-2 text-xs border rounded-md focus:ring-2 focus:ring-primary/20 outline-none resize-none"
                                    placeholder="Изоҳ..."
                                    defaultValue={note}
                                    onBlur={(e) => onCommentChange(student.id, date, e.target.value.trim())}
                                  />
                                </PopoverContent>
                              </Popover>
                            )}
                          </div>
                        </td>
                      );
                    })}

                    <td className="sticky right-0 z-30 bg-card border-b border-l p-2 text-center">
                      <span
                        className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-[11px] font-bold tabular-nums"
                        style={{
                          background: stats[student.id]?.pct >= 75 ? "hsl(142 71% 38% / 0.12)" : stats[student.id]?.pct >= 50 ? "hsl(38 92% 50% / 0.12)" : "hsl(0 84% 55% / 0.12)",
                          color: stats[student.id]?.pct >= 75 ? "hsl(142 71% 28%)" : stats[student.id]?.pct >= 50 ? "hsl(38 92% 32%)" : "hsl(0 84% 38%)",
                        }}
                      >
                        {stats[student.id]?.pct ?? 0}%
                      </span>
                    </td>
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

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn("w-2.5 h-2.5 rounded-full", dot)} />
      <span className="text-xs font-bold text-muted-foreground">{label}</span>
    </div>
  );
}
