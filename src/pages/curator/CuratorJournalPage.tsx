import { useEffect, useMemo, useState } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCuratorGroup } from "./useCuratorGroup";
import { useCurrentSemester, useCuratorStudents, useCuratorSubjects } from "./curatorData";
import { ScrollText, AlertTriangle } from "lucide-react";
import { Database } from "@/integrations/supabase/types";
import { JournalGrid, AttStatus, JournalStudent } from "@/components/journal/JournalGrid";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export default function CuratorJournalPage() {
  const { groupId, group, loading: groupLoading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState<string>("");
  const [monthDate, setMonthDate] = useState(new Date());

  const semesterQuery = useCurrentSemester("curator-journal-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const studentsQuery = useCuratorStudents(groupId);
  const subjects = subjectsQuery.data ?? [];
  const students: JournalStudent[] = useMemo(
    () => (studentsQuery.data ?? []).map((s) => ({
      id: s.id,
      student_id_number: s.student_id_number,
      first_name: s.profile?.first_name,
      last_name: s.profile?.last_name,
    })),
    [studentsQuery.data]
  );

  useEffect(() => {
    if (subjects.length === 0) {
      if (subjectId) setSubjectId("");
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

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
    return eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) })
      .filter((d) => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);

  const dateKeys = useMemo(() => lessonDates.map((d) => format(d, "yyyy-MM-dd")), [lessonDates]);

  const journalQuery = useQuery({
    queryKey: ["curator-journal", groupId, subjectId, semester?.id, format(monthDate, "yyyy-MM"), (scheduleLessons as any[]).length],
    enabled: !!groupId && !!subjectId && !!semester?.id && dateKeys.length > 0,
    queryFn: async () => {
      const lessonIds = (scheduleLessons as any[]).map((l) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);

      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i) => { if (i.topic) tMap[i.lesson_date] = i.topic; });

      const instIds = (insts ?? []).map((i) => i.id);
      const aMap: Record<string, AttStatus> = {};
      const cMap: Record<string, string> = {};
      if (instIds.length) {
        const { data: attRows } = await supabase
          .from("attendance")
          .select("student_id, status, notes, lesson_instance_id")
          .in("lesson_instance_id", instIds);
        const instById = Object.fromEntries((insts ?? []).map((i) => [i.id, i.lesson_date]));
        (attRows ?? []).forEach((r: any) => {
          const d = instById[r.lesson_instance_id];
          if (d) {
            aMap[`${r.student_id}|${d}`] = r.status;
            if (r.notes) cMap[`${r.student_id}|${d}`] = r.notes;
          }
        });
      }
      return { topics: tMap, attendance: aMap, comments: cMap };
    },
  });

  const isLoading = groupLoading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || journalQuery.isLoading;

  if (groupLoading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }
  if (!groupId) {
    return (
      <div className="py-16 flex flex-col items-center gap-3">
        <AlertTriangle className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ таъин нашудааст</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
          <ScrollText className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
          Журнали гурӯҳи {group?.name}
        </h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Давомот аз рӯи фанҳо ва моҳҳо (танҳо тамошо)
        </p>
      </div>

      <JournalGrid
        mode="view"
        monthDate={monthDate}
        onPrevMonth={() => setMonthDate((d) => subMonths(d, 1))}
        onNextMonth={() => setMonthDate((d) => addMonths(d, 1))}
        primarySelect={{
          value: subjectId,
          onChange: setSubjectId,
          placeholder: "Фанро интихоб кунед",
          options: subjects.map((s) => ({ value: s.id, label: s.name_tg })),
        }}
        students={students}
        lessonDates={lessonDates}
        attendance={journalQuery.data?.attendance ?? {}}
        comments={journalQuery.data?.comments ?? {}}
        topics={journalQuery.data?.topics ?? {}}
        loading={isLoading}
        emptyHint={
          subjects.length === 0
            ? "Дар ин гурӯҳ ягон фан ёфт нашуд"
            : students.length === 0
            ? "Дар ин гурӯҳ ягон донишҷӯи фаъол нест"
            : "Дар ин моҳ ягон дарс ёфт нашуд"
        }
        badgeLabel="Танҳо тамошо"
      />
    </div>
  );
}
