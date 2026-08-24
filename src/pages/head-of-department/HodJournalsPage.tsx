import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { JournalGrid, AttStatus, JournalStudent } from "@/components/journal/JournalGrid";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNIVERSITY_NAME } from "@/lib/documentDesign";
import { NotebookPen } from "lucide-react";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export default function HodJournalsPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const departmentId = roles.find((r) => r.role === "head_of_department")?.department_id;

  const [monthDate, setMonthDate] = useState(new Date());
  const [teacherId, setTeacherId] = useState("");
  const [loadId, setLoadId] = useState("");
  const [semesterId, setSemesterId] = useState("");

  // Recent semesters, not just "is_current" — if the current semester's
  // schedule hasn't been generated yet, the HOD would otherwise be stuck
  // looking at a permanently-empty journal with no way to check another term.
  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-journal-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, is_current, academic_year:academic_years(name)")
        .order("start_date", { ascending: false })
        .limit(6);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!semesterId && (semesters as any[]).length) {
      const current = (semesters as any[]).find((s) => s.is_current);
      setSemesterId(current?.id ?? (semesters as any[])[0].id);
    }
  }, [semesters, semesterId]);

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-journal-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: urRows } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("department_id", departmentId!)
        .eq("role", "teacher")
        .is("revoked_at", null);
      const userIds = (urRows ?? []).map((r: any) => r.user_id).filter(Boolean);
      if (!userIds.length) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);
      return (profs ?? [])
        .map((p: any) => ({ user_id: p.user_id, name: `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
  });

  useEffect(() => {
    if (!teacherId && (teachers as any[]).length) setTeacherId((teachers as any[])[0].user_id);
  }, [teachers, teacherId]);

  const { data: loads = [] } = useQuery({
    queryKey: ["hod-journal-loads", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, group:groups(id,name), subject:subjects(id,name_tg)")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  useEffect(() => {
    if ((loads as any[]).length) setLoadId((loads as any[])[0].id);
    else setLoadId("");
  }, [loads]);

  const currentLoad = (loads as any[]).find((l) => l.id === loadId);
  const groupId = currentLoad?.group?.id;
  const subjectId = currentLoad?.subject?.id;
  const currentTeacher = (teachers as any[]).find((tc) => tc.user_id === teacherId);
  const currentSemester = (semesters as any[]).find((s) => s.id === semesterId);

  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["hod-journal-sched", teacherId, semesterId, groupId, subjectId],
    enabled: !!teacherId && !!semesterId && !!groupId && !!subjectId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      return data ?? [];
    },
  });

  const lessonDates = useMemo(() => {
    if (!(scheduleLessons as any[]).length) return [];
    const weekdays = new Set((scheduleLessons as any[]).map((l: any) => l.weekday));
    return eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) })
      .filter((d) => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);
  const dateKeys = useMemo(() => lessonDates.map((d) => format(d, "yyyy-MM-dd")), [lessonDates]);

  const { data: students = [], isLoading: studentsLoading } = useQuery<JournalStudent[]>({
    queryKey: ["hod-journal-students", groupId],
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

  const monthKey = format(monthDate, "yyyy-MM");
  const { data: attData = { att: {} as Record<string, AttStatus>, topics: {} as Record<string, string> }, isLoading: attLoading } = useQuery({
    queryKey: ["hod-journal-att", teacherId, semesterId, groupId, subjectId, monthKey],
    enabled: !!groupId && !!subjectId && !!semesterId && !!teacherId && dateKeys.length > 0,
    queryFn: async () => {
      const { data: sched } = await supabase
        .from("schedule_lessons")
        .select("id")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      const lessonIds = (sched ?? []).map((l: any) => l.id);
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

  if (!departmentId) {
    return (
      <div className="p-12 text-center text-sm font-bold text-muted-foreground">
        {t('hodJournalsPage.noDept')}
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodJournalsPage.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodJournalsPage.subtitle')}</p>
        </div>
        <div className="w-[220px]">
          <Select value={semesterId} onValueChange={(v) => { setSemesterId(v); setLoadId(""); }}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Семестр" /></SelectTrigger>
            <SelectContent>
              {(semesters as any[]).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {(s.academic_year as any)?.name} — {s.type === "autumn" ? "Тирамоҳ" : s.type === "spring" ? "Баҳор" : s.type}{s.is_current ? " (ҷорӣ)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {currentLoad && (
        <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <NotebookPen className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
            </div>
            <div>
              <p className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Феҳристи ҳузуру ғоиб</p>
              <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{UNIVERSITY_NAME} · Ҳуҷҷати расмии кафедра</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Фан</p>
              <p className="text-[13px] font-bold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>{currentLoad.subject?.name_tg ?? "—"}</p>
            </div>
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ</p>
              <p className="text-[13px] font-bold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>{currentLoad.group?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгор</p>
              <p className="text-[13px] font-bold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>{currentTeacher?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Семестр</p>
              <p className="text-[13px] font-bold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>
                {currentSemester ? `${(currentSemester.academic_year as any)?.name} — ${currentSemester.type === "autumn" ? "Тирамоҳ" : currentSemester.type === "spring" ? "Баҳор" : currentSemester.type}` : "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      <JournalGrid
        mode="view"
        monthDate={monthDate}
        onPrevMonth={() => setMonthDate((d) => subMonths(d, 1))}
        onNextMonth={() => setMonthDate((d) => addMonths(d, 1))}
        primarySelect={{
          value: teacherId,
          onChange: (v) => { setTeacherId(v); setLoadId(""); },
          placeholder: t('hodJournalsPage.selectTeacher'),
          options: (teachers as any[]).map((tc) => ({ value: tc.user_id, label: tc.name })),
        }}
        secondarySelect={{
          value: loadId,
          onChange: setLoadId,
          placeholder: t('hodJournalsPage.selectLoad'),
          options: (loads as any[]).map((l) => ({ value: l.id, label: `${l.group?.name} · ${l.subject?.name_tg}` })),
          disabled: !(loads as any[]).length,
        }}
        students={students}
        lessonDates={lessonDates}
        attendance={attData.att}
        topics={attData.topics}
        loading={isLoading}
        emptyHint={
          !teacherId
            ? t('hodJournalsPage.emptySelectTeacher')
            : !loadId
            ? t('hodJournalsPage.emptySelectLoad')
            : t('hodJournalsPage.emptyNoLessons')
        }
        badgeLabel={t('hodJournalsPage.badgeViewOnly')}
      />
    </div>
  );
}
