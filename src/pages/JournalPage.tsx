import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { BookOpen } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { JournalGrid, AttStatus, JournalStudent } from "@/components/journal/JournalGrid";
import { useTranslation } from "react-i18next";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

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

  return (
    <div className="space-y-6 p-4 md:p-6 animate-in fade-in duration-300">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">{t('journal.title')}</h1>
          <p className="text-xs text-muted-foreground font-medium">{t('journal.subtitle')}</p>
        </div>
      </div>

      <JournalGrid
        mode="view"
        monthDate={monthDate}
        onPrevMonth={() => setMonthDate((d) => subMonths(d, 1))}
        onNextMonth={() => setMonthDate((d) => addMonths(d, 1))}
        primarySelect={
          isStudent
            ? undefined
            : {
                value: groupId,
                onChange: (v) => { setGroupId(v); setSubjectId(""); },
                placeholder: t('journal.selectGroup'),
                options: (groups as any[]).map((g) => ({ value: g.id, label: g.name })),
              }
        }
        secondarySelect={{
          value: subjectId,
          onChange: setSubjectId,
          placeholder: t('journal.selectSubject'),
          options: (subjects as any[]).map((s) => ({ value: s.id, label: s.name_tg })),
          disabled: !subjects.length,
        }}
        students={students}
        lessonDates={lessonDates}
        attendance={attData.att}
        topics={attData.topics}
        loading={isLoading}
        emptyHint={
          !groupId
            ? t('journal.selectGroup')
            : !subjectId
            ? t('journal.selectSubject')
            : t('journal.noLessons')
        }
        badgeLabel={t('journal.viewOnly')}
      />
    </div>
  );
}
