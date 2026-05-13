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
  const students = (studentsQuery.data ?? []) as JournalStudent[];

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
      if (instIds.length) {
        const { data: attRows } = await supabase
          .from("attendance")
          .select("student_id, status, lesson_instance_id")
          .in("lesson_instance_id", instIds);
        const instById = Object.fromEntries((insts ?? []).map((i) => [i.id, i.lesson_date]));
        (attRows ?? []).forEach((r: any) => {
          const d = instById[r.lesson_instance_id];
          if (d) aMap[`${r.student_id}|${d}`] = r.status;
        });
      }
      return { topics: tMap, attendance: aMap };
    },
  });

  const isLoading = groupLoading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || journalQuery.isLoading;

  if (groupLoading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card py-20 text-center">
        <AlertTriangle className="h-10 w-10 text-muted-foreground opacity-40" />
        <p className="text-sm font-bold text-foreground">Гурӯҳ таъин нашудааст</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2 text-foreground">
          <ScrollText className="h-6 w-6 text-primary" />
          Журнали гурӯҳи {group?.name}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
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
