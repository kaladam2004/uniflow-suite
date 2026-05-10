import { useEffect, useMemo, useState } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCuratorGroup } from "./useCuratorGroup";
import { studentName, useCurrentSemester, useCuratorStudents, useCuratorSubjects, formatTeacher } from "./curatorData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Check, X, Clock, AlertCircle, ChevronLeft, ChevronRight, BookOpen, Users, ScrollText } from "lucide-react";
import { Database } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";

type AttStatus = Database["public"]["Enums"]["attendance_status"];

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

const STATUS_META: Record<AttStatus, { label: string; bg: string; text: string; icon: React.ReactNode }> = {
  present: { label: "Ҳозир", bg: "hsl(160 70% 36% / 0.15)", text: "hsl(160 70% 26%)", icon: <Check style={{ width: 13, height: 13 }} strokeWidth={3} /> },
  absent:  { label: "Ғоиб",  bg: "hsl(346 78% 52% / 0.15)", text: "hsl(346 78% 38%)", icon: <X style={{ width: 13, height: 13 }} strokeWidth={3} /> },
  late:    { label: "Дер",   bg: "hsl(38 90% 50% / 0.15)", text: "hsl(38 90% 32%)", icon: <Clock style={{ width: 11, height: 11 }} strokeWidth={2.5} /> },
  excused: { label: "Узр",   bg: "hsl(217 80% 52% / 0.15)", text: "hsl(217 80% 36%)", icon: <AlertCircle style={{ width: 11, height: 11 }} strokeWidth={2.5} /> },
};

export default function CuratorJournalPage() {
  const { groupId, group, loading: groupLoading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState<string>("");
  const [monthDate, setMonthDate] = useState(new Date());

  const semesterQuery = useCurrentSemester("curator-journal-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const studentsQuery = useCuratorStudents(groupId);
  const subjects = subjectsQuery.data ?? [];
  const students = studentsQuery.data ?? [];

  useEffect(() => {
    if (subjects.length === 0) {
      if (subjectId) setSubjectId("");
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  /* ── Schedule ── */
  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["curator-sched", groupId, subjectId, semester?.id],
    enabled: !!groupId && !!subjectId && !!semester?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("semester_id", semester!.id)
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId);
      return data ?? [];
    },
  });

  const lessonDates = useMemo(() => {
    if (!(scheduleLessons as any[]).length) return [];
    const weekdays = new Set((scheduleLessons as any[]).map((l) => l.weekday));
    return eachDayOfInterval({
      start: startOfMonth(monthDate),
      end:   endOfMonth(monthDate),
    }).filter((d) => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);

  const dateKeys = lessonDates.map((d) => format(d, "yyyy-MM-dd"));

  /* ── Journal Data ── */
  const [att, setAtt] = useState<Record<string, AttStatus>>({});
  const [topics, setTopics] = useState<Record<string, string>>({});
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (!groupId || !subjectId || !semester?.id || !dateKeys.length) {
      setTopics({}); setAtt({}); return;
    }
    let cancelled = false;
    (async () => {
      setLoadingData(true);
      const lessonIds = (scheduleLessons as any[]).map((l) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);
      
      if (cancelled) return;

      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i) => { if (i.topic) tMap[i.lesson_date] = i.topic; });
      setTopics(tMap);

      const instIds = (insts ?? []).map((i) => i.id);
      if (!instIds.length) { setAtt({}); setLoadingData(false); return; }

      const { data: attRows } = await supabase
        .from("attendance")
        .select("student_id, status, lesson_instance_id")
        .in("lesson_instance_id", instIds);

      const instById = Object.fromEntries((insts ?? []).map((i) => [i.id, i.lesson_date]));
      const aMap: Record<string, AttStatus> = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) aMap[`${r.student_id}|${d}`] = r.status;
      });

      setAtt(aMap);
      setLoadingData(false);
    })();
    return () => { cancelled = true; };
  }, [groupId, subjectId, semester?.id, monthDate, scheduleLessons]);

  /* ── Stats ── */
  const stats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; e: number; pct: number }> = {};
    (students as any[]).forEach((s) => {
      let p = 0, a = 0, l = 0, ex = 0;
      dateKeys.forEach((d) => {
        const v = att[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") ex++;
      });
      const total = p + a + l + ex;
      out[s.id] = { p, a, l, e: ex, pct: total ? Math.round(((p + l + ex) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, att]);

  const selectedSubject = subjects.find((s) => s.id === subjectId);
  const isLoading = groupLoading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || loadingData;

  if (groupLoading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <ScrollText className="h-6 w-6 text-primary" />
            Давомоти гурӯҳи {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Давомоти донишҷӯён аз рӯи фанҳо ва моҳҳо (танҳо хондан)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={subjectId} onValueChange={setSubjectId} disabled={subjects.length === 0}>
            <SelectTrigger className="h-9 w-[260px] text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              <SelectValue placeholder="Фанро интихоб кунед" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => <SelectItem key={s.id} value={s.id} className="text-[12px]">{s.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>

          {/* Month nav */}
          <div className="flex items-center rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
            <button onClick={() => setMonthDate((d) => subMonths(d, 1))} className="h-9 w-9 flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] px-2 text-center text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
              {format(monthDate, "LLLL yyyy")}
            </span>
            <button onClick={() => setMonthDate((d) => addMonths(d, 1))} className="h-9 w-9 flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button onClick={() => setMonthDate(new Date())} className="h-9 px-3 rounded-xl text-[11px] font-bold transition-colors hover:bg-[hsl(var(--accent))]" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}>
            Имрӯз
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 text-[11px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {(Object.keys(STATUS_META) as AttStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className="h-5 w-5 rounded-md flex items-center justify-center" style={{ background: STATUS_META[s].bg, color: STATUS_META[s].text }}>{STATUS_META[s].icon}</span>
            <span style={{ color: "hsl(var(--muted-foreground))" }}>{STATUS_META[s].label}</span>
          </span>
        ))}
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-sm text-muted-foreground">Боркунӣ...</div>
      ) : subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="Фан ва гурӯҳро интихоб кунед" hint="Дар ин гурӯҳ ягон фан ёфт нашуд." />
      ) : students.length === 0 ? (
        <EmptyState icon={Users} title="Гурӯҳ донишҷӯ надорад" hint="Дар ин гурӯҳ ягон донишҷӯи фаъол сабт нашудааст." />
      ) : (
        <div className="overflow-hidden rounded-xl bg-card border shadow-sm">
          <div className="overflow-auto" style={{ maxHeight: "65vh" }}>
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-30 min-w-[220px] px-4 py-3 text-left text-[10px] font-black uppercase tracking-wider" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                    Донишҷӯ
                  </th>
                  {dateKeys.length === 0 && (
                    <th className="sticky top-0 z-20 px-4 py-3 text-center text-[10px] font-black uppercase tracking-wider" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                      Дар ин моҳ дарс ёфт нашуд
                    </th>
                  )}
                  {lessonDates.map((d) => {
                    const k = format(d, "yyyy-MM-dd");
                    const isToday = format(new Date(), "yyyy-MM-dd") === k;
                    return (
                      <th key={k} className="sticky top-0 z-20 min-w-[56px] px-1 py-2 text-center" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))", background: isToday ? "hsl(239 84% 60% / 0.08)" : "hsl(var(--card))" }}>
                        <div className="text-[9px] font-bold uppercase" style={{ color: isToday ? "hsl(239 84% 50%)" : "hsl(var(--muted-foreground))" }}>{format(d, "EEE")}</div>
                        <div className="text-[13px] font-black tabular-nums" style={{ color: isToday ? "hsl(239 84% 50%)" : "hsl(var(--foreground))" }}>{format(d, "d")}</div>
                        {topics[k] && <div className="mx-auto mt-0.5 h-1.5 w-1.5 rounded-full" style={{ background: "hsl(239 84% 60%)" }} title={topics[k]} />}
                      </th>
                    );
                  })}
                  <th className="sticky right-0 top-0 z-30 min-w-[72px] px-2 py-3 text-center text-[10px] font-black uppercase tracking-wider" style={{ borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, idx) => (
                  <tr key={s.id} className="group">
                    <th className="sticky left-0 z-10 px-4 py-2.5 text-left transition-colors group-hover:brightness-95" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-[10px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{studentName(s)}</div>
                          <div className="text-[9px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number ?? "—"}</div>
                        </div>
                      </div>
                    </th>
                    {dateKeys.length === 0 && (
                      <td className="p-0 text-center text-xs text-muted-foreground" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
                        —
                      </td>
                    )}
                    {dateKeys.map((d) => {
                      const key = `${s.id}|${d}`;
                      const v = att[key];
                      const meta = v ? STATUS_META[v] : null;
                      return (
                        <td key={d} className="p-0" style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))" }}>
                          <div className="relative flex h-11 w-full items-center justify-center" style={{ background: meta ? meta.bg : "transparent" }} title={topics[d] ? `${topics[d]} - ${meta?.label ?? "Қайд нашудааст"}` : meta?.label ?? "Қайд нашудааст"}>
                            {meta ? <span style={{ color: meta.text }}>{meta.icon}</span> : <span className="text-[10px] font-light opacity-50" style={{ color: "hsl(var(--muted-foreground))" }}>·</span>}
                          </div>
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 px-2 py-2.5 text-center transition-colors group-hover:brightness-95" style={{ borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
                      {stats[s.id] && (
                        <span className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-[11px] font-bold tabular-nums" style={{
                          background: stats[s.id].pct >= 75 ? "hsl(160 70% 36% / 0.12)" : stats[s.id].pct >= 50 ? "hsl(38 90% 50% / 0.12)" : "hsl(346 78% 52% / 0.12)",
                          color: stats[s.id].pct >= 75 ? "hsl(160 70% 26%)" : stats[s.id].pct >= 50 ? "hsl(38 90% 32%)" : "hsl(346 78% 38%)",
                        }}>
                          {stats[s.id].pct}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ icon: Icon, title, hint }: { icon: any; title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl py-20 text-center" style={{ border: "1px dashed hsl(var(--border))", background: "hsl(var(--card))" }}>
      <Icon className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
      <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</p>
      <p className="max-w-sm text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p>
    </div>
  );
}
