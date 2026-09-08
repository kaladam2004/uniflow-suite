import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { BookOpen, ChevronLeft, ChevronRight, CalendarX2, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";
import { useTranslation } from "react-i18next";

type AttStatus = Database["public"]["Enums"]["attendance_status"];

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const MONTHS_TG = ["Январ", "Феврал", "Март", "Апрел", "Май", "Июн", "Июл", "Август", "Сентябр", "Октябр", "Ноябр", "Декабр"];
const WEEKDAY_TG = ["Якшанбе", "Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе"];

const STATUS_META: Record<AttStatus, { label: string; badge: string }> = {
  present: { label: "Ҳозир", badge: "nx-badge-emerald" },
  absent: { label: "Ғоиб", badge: "nx-badge-rose" },
  late: { label: "Дер", badge: "nx-badge-amber" },
  excused: { label: "Узр", badge: "nx-badge-amber" },
};

function pctBadge(pct: number, total: number) {
  if (!total) return "nx-badge-indigo";
  if (pct >= 90) return "nx-badge-emerald";
  if (pct >= 75) return "nx-badge-amber";
  return "nx-badge-rose";
}
function pctColor(pct: number, total: number) {
  if (!total) return "hsl(var(--nx-t4))";
  if (pct >= 90) return "hsl(var(--nx-emerald))";
  if (pct >= 75) return "hsl(var(--nx-amber))";
  return "hsl(var(--nx-rose))";
}

export default function StudentJournalPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [monthDate, setMonthDate] = useState(new Date());

  const { data: semester } = useQuery({
    queryKey: ["sjp-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  const { data: myStudent } = useQuery({
    queryKey: ["sjp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("id, group_id").eq("user_id", user!.id).is("deleted_at", null).maybeSingle()).data,
  });
  const groupId = myStudent?.group_id;
  const myStudentId = myStudent?.id;

  // Every subject the student's group has this semester — all at once, not one at a time.
  const { data: subjects = [] } = useQuery({
    queryKey: ["sjp-subjects", groupId, semesterId],
    enabled: !!groupId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("subject:subjects(id, name_tg)")
        .eq("group_id", groupId!)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      const seen = new Set<string>();
      return (data ?? [])
        .map((r: any) => r.subject)
        .filter((s: any) => s && !seen.has(s.id) && seen.add(s.id))
        .sort((a: any, b: any) => (a.name_tg ?? "").localeCompare(b.name_tg ?? ""));
    },
  });

  // Every scheduled lesson for the whole group this semester (all subjects) — one query.
  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["sjp-sched", groupId, semesterId],
    enabled: !!groupId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, subject_id")
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId!);
      return data ?? [];
    },
  });

  const monthKey = format(monthDate, "yyyy-MM");
  const monthStart = format(startOfMonth(monthDate), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(monthDate), "yyyy-MM-dd");

  // This student's own attendance rows only — attendance is never fetched for anyone else.
  const { data: attData = { att: {} as Record<string, AttStatus>, topics: {} as Record<string, string> }, isLoading } = useQuery({
    queryKey: ["sjp-att", groupId, semesterId, monthKey, myStudentId],
    enabled: !!groupId && !!semesterId && !!myStudentId && scheduleLessons.length > 0,
    queryFn: async () => {
      const lessonIds = (scheduleLessons as any[]).map((l: any) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic, schedule_lesson_id")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", monthStart)
        .lte("lesson_date", monthEnd);
      const topics: Record<string, string> = {};
      (insts ?? []).forEach((i: any) => {
        if (i.topic) topics[`${i.schedule_lesson_id}|${i.lesson_date}`] = i.topic;
      });
      const instIds = (insts ?? []).map((i: any) => i.id);
      if (!instIds.length) return { att: {}, topics };
      const { data: attRows } = await supabase
        .from("attendance")
        .select("status, lesson_instance_id")
        .eq("student_id", myStudentId!)
        .in("lesson_instance_id", instIds);
      const instMeta = Object.fromEntries((insts ?? []).map((i: any) => [i.id, { date: i.lesson_date, lesson: i.schedule_lesson_id }]));
      const att: Record<string, AttStatus> = {};
      (attRows ?? []).forEach((r: any) => {
        const meta = instMeta[r.lesson_instance_id];
        if (meta) att[`${meta.lesson}|${meta.date}`] = r.status;
      });
      return { att, topics };
    },
  });

  // Per-subject: which dates in the visible month this subject actually met on.
  const subjectDates = useMemo(() => {
    const map: Record<string, { lessons: { id: string; weekday: string }[]; dates: Date[] }> = {};
    (subjects as any[]).forEach((s) => {
      const lessons = (scheduleLessons as any[]).filter((l: any) => l.subject_id === s.id);
      const wkSet = new Set(lessons.map((l: any) => l.weekday));
      const dates = eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) })
        .filter((d) => wkSet.has(WEEKDAY_KEYS[d.getDay()]));
      map[s.id] = { lessons, dates };
    });
    return map;
  }, [subjects, scheduleLessons, monthDate]);

  // My overall stats for the visible month, across every subject.
  const myOverall = useMemo(() => {
    let p = 0, a = 0, l = 0, e = 0;
    Object.values(attData.att).forEach((v) => {
      if (v === "present") p++;
      else if (v === "absent") a++;
      else if (v === "late") l++;
      else if (v === "excused") e++;
    });
    const total = p + a + l + e;
    return { p, a, l, e, total, pct: total ? Math.round(((p + l + e) / total) * 100) : 0 };
  }, [attData]);

  const hasAnySubject = (subjects as any[]).length > 0;
  const isTodayKey = (d: string) => d === format(new Date(), "yyyy-MM-dd");

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-indigo flex items-center justify-center">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t("journal.title")}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t("journal.subtitle")}
          </p>
        </div>
      </div>

      {/* Month nav + "only me" indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 nx-fade-up">
        <div
          className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
        >
          <button
            onClick={() => setMonthDate((d) => subMonths(d, 1))}
            className="p-2 rounded-lg transition-colors hover:opacity-80"
            style={{ color: "hsl(var(--nx-t3))" }}
            aria-label="Моҳи гузашта"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div
            className="flex items-center h-8 px-4 rounded-lg text-[12px] font-bold text-white"
            style={{ background: "var(--gradient-primary)" }}
          >
            {MONTHS_TG[monthDate.getMonth()]} {monthDate.getFullYear()}
          </div>
          <button
            onClick={() => setMonthDate((d) => addMonths(d, 1))}
            className="p-2 rounded-lg transition-colors hover:opacity-80"
            style={{ color: "hsl(var(--nx-t3))" }}
            aria-label="Моҳи оянда"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="nx-badge nx-badge-indigo gap-1.5">
          <User className="h-3 w-3" />
          Танҳо ҳозирии шахсии шумо
        </div>
      </div>

      {/* Overall stats for the month, across every subject */}
      {hasAnySubject && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="nx-card nx-stat p-5 nx-fade-up">
            <div className="nx-stat-value mb-1" style={{ color: pctColor(myOverall.pct, myOverall.total) }}>
              {myOverall.total ? `${myOverall.pct}%` : "—"}
            </div>
            <div className="nx-stat-label">Ҳозирии умумии ман</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-emerald))" }}>{myOverall.p}</div>
            <div className="nx-stat-label">Ҳозир</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-rose))" }}>{myOverall.a}</div>
            <div className="nx-stat-label">Ғоиб</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "180ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-amber))" }}>{myOverall.l + myOverall.e}</div>
            <div className="nx-stat-label">Дер / Узр</div>
          </div>
        </div>
      )}

      {/* Per-subject breakdown */}
      {isLoading ? (
        <div className="nx-card p-8 flex items-center justify-center">
          <div className="w-8 h-8 rounded-xl nx-accent-indigo animate-pulse" />
        </div>
      ) : !hasAnySubject ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <CalendarX2 className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Дар ин семестр ягон фан тайин нашудааст</p>
        </div>
      ) : (
        <div className="space-y-4">
          {(subjects as any[]).map((s, si) => {
            const { lessons, dates } = subjectDates[s.id] ?? { lessons: [], dates: [] };
            let p = 0, a = 0, l = 0, e = 0;
            const cells = dates.map((d) => {
              const k = format(d, "yyyy-MM-dd");
              const lesson = lessons.find((ls) => ls.weekday === WEEKDAY_KEYS[d.getDay()]);
              const status = lesson ? attData.att[`${lesson.id}|${k}`] : undefined;
              const topic = lesson ? attData.topics[`${lesson.id}|${k}`] : undefined;
              if (status === "present") p++;
              else if (status === "absent") a++;
              else if (status === "late") l++;
              else if (status === "excused") e++;
              return { date: d, key: k, status, topic };
            });
            const total = p + a + l + e;
            const pct = total ? Math.round(((p + l + e) / total) * 100) : 0;

            return (
              <div key={s.id} className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: `${si * 40}ms` }}>
                <div
                  className="px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap"
                  style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
                >
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{s.name_tg}</p>
                  <span className={cn("nx-badge", pctBadge(pct, total))}>
                    {cells.length === 0 ? "Дарс нест" : total === 0 ? "Сабт нашудааст" : `${pct}%`}
                  </span>
                </div>

                {cells.length === 0 ? (
                  <p className="p-5 text-[12px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>
                    Дар ин моҳ дарси ин фан нест
                  </p>
                ) : (
                  <div className="p-4 flex gap-2 overflow-x-auto">
                    {cells.map((c) => {
                      const meta = c.status ? STATUS_META[c.status] : null;
                      const today = isTodayKey(c.key);
                      return (
                        <div
                          key={c.key}
                          title={c.topic}
                          className="flex-shrink-0 w-[74px] rounded-xl p-2.5 text-center"
                          style={{
                            background: today ? "hsl(var(--nx-indigo) / 0.08)" : "hsl(var(--nx-overlay) / 0.4)",
                            border: today ? "1px solid hsl(var(--nx-indigo) / 0.3)" : "1px solid hsl(var(--nx-line))",
                          }}
                        >
                          <p className="text-[11px] font-bold" style={{ color: today ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-t2))" }}>
                            {format(c.date, "d")} {MONTHS_TG[c.date.getMonth()].slice(0, 3)}
                          </p>
                          <p className="text-[9px] font-medium mb-1.5" style={{ color: "hsl(var(--nx-t4))" }}>{WEEKDAY_TG[c.date.getDay()]}</p>
                          {meta ? (
                            <span className={cn("nx-badge", meta.badge)}>{meta.label}</span>
                          ) : (
                            <span className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
