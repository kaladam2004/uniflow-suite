import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { BookOpen, ChevronLeft, ChevronRight, Eye, CalendarX2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { AttStatus, JournalStudent } from "@/components/journal/JournalGrid";
import { cn, initials } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const MONTHS_TG = ["Январ", "Феврал", "Март", "Апрел", "Май", "Июн", "Июл", "Август", "Сентябр", "Октябр", "Ноябр", "Декабр"];
const WEEKDAY_TG = ["Якшанбе", "Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе"];

const STATUS_META: Record<AttStatus, { label: string; badge: string }> = {
  present: { label: "Ҳозир", badge: "nx-badge-emerald" },
  absent: { label: "Ғоиб", badge: "nx-badge-rose" },
  late: { label: "Дер", badge: "nx-badge-amber" },
  excused: { label: "Узр", badge: "nx-badge-amber" },
};

function pctColor(pct: number, total: number) {
  if (!total) return "hsl(var(--nx-t4))";
  if (pct >= 90) return "hsl(var(--nx-emerald))";
  if (pct >= 75) return "hsl(var(--nx-amber))";
  return "hsl(var(--nx-rose))";
}
function pctBadge(pct: number, total: number) {
  if (!total) return "nx-badge-indigo";
  if (pct >= 90) return "nx-badge-emerald";
  if (pct >= 75) return "nx-badge-amber";
  return "nx-badge-rose";
}

export default function JournalPage() {
  const { user, primaryRole } = useAuth();
  const { t } = useTranslation();
  const isStudent = primaryRole === "student";

  const [monthDate, setMonthDate] = useState(new Date());
  const [groupId, setGroupId] = useState<string>("");
  const [subjectId, setSubjectId] = useState<string>("");

  // Active semester
  const { data: semester } = useQuery({
    queryKey: ["jp-active-semester"],
    queryFn: async () =>
      (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  // Auto-scope group for students
  const { data: studentRow } = useQuery({
    queryKey: ["jp-student-row", user?.id],
    enabled: !!user?.id && isStudent,
    queryFn: async () =>
      (await supabase.from("students").select("group_id").eq("user_id", user!.id).is("deleted_at", null).maybeSingle()).data,
  });
  useEffect(() => {
    if (isStudent && studentRow?.group_id && !groupId) setGroupId(studentRow.group_id);
  }, [isStudent, studentRow, groupId]);

  // Group list for managers
  const { data: groups = [] } = useQuery({
    queryKey: ["jp-groups"],
    enabled: !isStudent,
    queryFn: async () =>
      (await supabase.from("groups").select("id, name").is("deleted_at", null).order("name")).data ?? [],
  });

  // Subjects available for the chosen group via teacher_loads in the active semester
  const { data: subjects = [] } = useQuery({
    queryKey: ["jp-subjects", groupId, semesterId],
    enabled: !!groupId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("subject:subjects(id, name_tg)")
        .eq("group_id", groupId)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      const seen = new Set<string>();
      return (data ?? [])
        .map((r: any) => r.subject)
        .filter((s: any) => s && !seen.has(s.id) && seen.add(s.id));
    },
  });

  useEffect(() => {
    if (subjects.length === 0) { if (subjectId) setSubjectId(""); return; }
    if (!subjectId || !subjects.some((s: any) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  // Schedule lessons for (group, subject, semester)
  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["jp-sched", groupId, subjectId, semesterId],
    enabled: !!groupId && !!subjectId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      return data ?? [];
    },
  });

  const lessonDates = useMemo(() => {
    if (!(scheduleLessons as any[]).length) return [];
    const wkSet = new Set((scheduleLessons as any[]).map((l: any) => l.weekday));
    return eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) })
      .filter((d) => wkSet.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);
  const dateKeys = useMemo(() => lessonDates.map((d) => format(d, "yyyy-MM-dd")), [lessonDates]);

  // Students
  const { data: students = [], isLoading: studentsLoading } = useQuery<JournalStudent[]>({
    queryKey: ["jp-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data: studs } = await supabase
        .from("students")
        .select("id, user_id, student_id_number")
        .eq("group_id", groupId)
        .is("deleted_at", null);
      const ids = (studs ?? []).map((s: any) => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, avatar_url")
        .in("user_id", ids);
      return (studs ?? [])
        .map((s: any) => {
          const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
          return {
            id: s.id,
            student_id_number: s.student_id_number,
            first_name: p?.first_name ?? "",
            last_name: p?.last_name ?? "",
            avatar_url: p?.avatar_url,
          };
        })
        .sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  // Attendance + topics
  const monthKey = format(monthDate, "yyyy-MM");
  const { data: attData = { att: {} as Record<string, AttStatus>, topics: {} as Record<string, string> }, isLoading: attLoading } = useQuery({
    queryKey: ["jp-att", groupId, subjectId, semesterId, monthKey],
    enabled: !!groupId && !!subjectId && !!semesterId && dateKeys.length > 0,
    queryFn: async () => {
      const lessonIds = (scheduleLessons as any[]).map((l: any) => l.id);
      if (!lessonIds.length) return { att: {}, topics: {} };
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);
      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i: any) => { if (i.topic) tMap[i.lesson_date] = i.topic; });
      const instIds = (insts ?? []).map((i: any) => i.id);
      if (!instIds.length) return { att: {}, topics: tMap };
      const { data: attRows } = await supabase
        .from("attendance")
        .select("student_id, status, lesson_instance_id")
        .in("lesson_instance_id", instIds);
      const instById = Object.fromEntries((insts ?? []).map((i: any) => [i.id, i.lesson_date]));
      const aMap: Record<string, AttStatus> = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) aMap[`${r.student_id}|${d}`] = r.status;
      });
      return { att: aMap, topics: tMap };
    },
  });

  const isLoading = studentsLoading || attLoading;

  // Per-student attendance breakdown for the visible month
  const rowStats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; e: number; total: number; pct: number }> = {};
    (students as JournalStudent[]).forEach((s) => {
      let p = 0, a = 0, l = 0, e = 0;
      dateKeys.forEach((d) => {
        const v = attData.att[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") e++;
      });
      const total = p + a + l + e;
      out[s.id] = { p, a, l, e, total, pct: total ? Math.round(((p + l + e) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, attData]);

  // Whole-group breakdown for the visible month
  const groupStats = useMemo(() => {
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

  const emptyMessage = !groupId
    ? t('journal.selectGroup')
    : !subjectId
    ? t('journal.selectSubject')
    : t('journal.noLessons');
  const showTable = !isLoading && groupId && subjectId && students.length > 0 && lessonDates.length > 0;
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
            {t('journal.title')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('journal.subtitle')}
          </p>
        </div>
      </div>

      {/* Filter bar: month nav + group select (managers only) + view-only badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 nx-fade-up">
        <div className="flex flex-wrap items-center gap-3">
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

          {!isStudent && (
            <select
              value={groupId}
              onChange={(e) => { setGroupId(e.target.value); setSubjectId(""); }}
              className="h-10 px-4 rounded-xl text-[12px] font-bold outline-none"
              style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
            >
              <option value="">{t('journal.selectGroup')}</option>
              {(groups as any[]).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="nx-badge nx-badge-indigo gap-1.5">
          <Eye className="h-3 w-3" />
          {t('journal.viewOnly')}
        </div>
      </div>

      {/* Subject tabs */}
      {subjects.length > 0 && (
        <div
          className="flex flex-wrap gap-1 p-1 rounded-xl nx-fade-up w-fit"
          style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
        >
          {(subjects as any[]).map((s) => (
            <button
              key={s.id}
              onClick={() => setSubjectId(s.id)}
              className={cn(
                "px-4 py-2 rounded-lg text-[12px] font-bold transition-all duration-200",
                subjectId === s.id ? "text-white" : "text-[hsl(var(--nx-t3))] hover:text-[hsl(var(--nx-t2))]"
              )}
              style={subjectId === s.id ? { background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" } : {}}
            >
              {s.name_tg}
            </button>
          ))}
        </div>
      )}

      {/* Attendance stats for the visible month */}
      {showTable && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="nx-card nx-stat p-5 nx-fade-up">
            <div className="nx-stat-value mb-1" style={{ color: pctColor(groupStats.pct, groupStats.total) }}>
              {groupStats.total ? `${groupStats.pct}%` : "—"}
            </div>
            <div className="nx-stat-label">Ҳозирии умумӣ</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-emerald))" }}>{groupStats.p}</div>
            <div className="nx-stat-label">Ҳозир</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-rose))" }}>{groupStats.a}</div>
            <div className="nx-stat-label">Ғоиб</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "180ms" }}>
            <div className="nx-stat-value mb-1" style={{ color: "hsl(var(--nx-amber))" }}>{groupStats.l + groupStats.e}</div>
            <div className="nx-stat-label">Дер / Узр</div>
          </div>
        </div>
      )}

      {/* Journal grid */}
      {isLoading ? (
        <div className="nx-card p-8 flex items-center justify-center">
          <div className="w-8 h-8 rounded-xl nx-accent-indigo animate-pulse" />
        </div>
      ) : !showTable ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <CalendarX2 className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>{emptyMessage}</p>
        </div>
      ) : (
        <div className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: "240ms" }}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th
                    className="sticky left-0 z-10 p-3 text-left min-w-[220px]"
                    style={{ background: "var(--nx-glass-bright)", borderBottom: "1px solid hsl(var(--nx-line))", borderRight: "1px solid hsl(var(--nx-line))" }}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>
                      Донишҷӯ ({students.length})
                    </span>
                  </th>
                  {lessonDates.map((date) => {
                    const k = format(date, "yyyy-MM-dd");
                    const today = isTodayKey(k);
                    return (
                      <th
                        key={k}
                        className="p-3 text-center min-w-[110px]"
                        style={{
                          borderBottom: "1px solid hsl(var(--nx-line))",
                          borderRight: "1px solid hsl(var(--nx-line))",
                          background: today ? "hsl(var(--nx-indigo) / 0.08)" : "transparent",
                        }}
                      >
                        <p className="text-[11px] font-bold" style={{ color: today ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-t2))" }}>
                          {format(date, "d")} {MONTHS_TG[date.getMonth()].slice(0, 3)}
                        </p>
                        <p className="text-[9px] font-medium" style={{ color: "hsl(var(--nx-t4))" }}>{WEEKDAY_TG[date.getDay()]}</p>
                        {attData.topics[k] && (
                          <p className="text-[9px] italic mt-1 truncate max-w-[110px] mx-auto" style={{ color: "hsl(var(--nx-t4))" }} title={attData.topics[k]}>
                            {attData.topics[k]}
                          </p>
                        )}
                      </th>
                    );
                  })}
                  <th
                    className="sticky right-0 z-10 p-3 text-center min-w-[70px]"
                    style={{ background: "var(--nx-glass-bright)", borderBottom: "1px solid hsl(var(--nx-line))", borderLeft: "1px solid hsl(var(--nx-line))" }}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>%</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(students as JournalStudent[]).map((student, idx) => {
                  const rs = rowStats[student.id];
                  return (
                    <tr key={student.id} className="hover:bg-[hsl(var(--nx-overlay)/0.3)] transition-colors">
                      <td
                        className="sticky left-0 z-10 p-3"
                        style={{ background: "var(--nx-glass-bright)", borderBottom: "1px solid hsl(var(--nx-line))", borderRight: "1px solid hsl(var(--nx-line))" }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-[10px] font-bold tabular-nums w-4 text-right flex-shrink-0" style={{ color: "hsl(var(--nx-t4))" }}>
                            {idx + 1}
                          </span>
                          {student.avatar_url ? (
                            <img src={student.avatar_url} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-[10px] font-bold nx-accent-indigo">
                              {initials(student.first_name, student.last_name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[12px] font-bold truncate" style={{ color: "hsl(var(--nx-t1))" }}>
                              {student.last_name} {student.first_name}
                            </p>
                            <p className="text-[10px] font-mono" style={{ color: "hsl(var(--nx-t4))" }}>
                              {student.student_id_number ?? "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {dateKeys.map((date) => {
                        const status = attData.att[`${student.id}|${date}`];
                        const meta = status ? STATUS_META[status] : null;
                        return (
                          <td
                            key={date}
                            className="p-2 text-center"
                            style={{ borderBottom: "1px solid hsl(var(--nx-line))", borderRight: "1px solid hsl(var(--nx-line))" }}
                          >
                            {meta ? (
                              <span className={cn("nx-badge", meta.badge)}>{meta.label}</span>
                            ) : (
                              <span className="text-xs" style={{ color: "hsl(var(--nx-t4))" }}>—</span>
                            )}
                          </td>
                        );
                      })}

                      <td
                        className="sticky right-0 z-10 p-2 text-center"
                        style={{ background: "var(--nx-glass-bright)", borderBottom: "1px solid hsl(var(--nx-line))", borderLeft: "1px solid hsl(var(--nx-line))" }}
                      >
                        <span className={cn("nx-badge", pctBadge(rs?.pct ?? 0, rs?.total ?? 0))}>
                          {rs?.total ? `${rs.pct}%` : "—"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
