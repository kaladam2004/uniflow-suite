import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutGrid,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

import {
  LinearShell,
  LinearCard,
  LinearCardHeader,
  LinearStat,
  LinearEmpty,
  LinearListRow,
} from "@/components/linear";

const WEEKDAY_MAP: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 0,
};

function todayWeekdayKey(): keyof typeof WEEKDAY_MAP {
  const days: (keyof typeof WEEKDAY_MAP)[] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  return days[new Date().getDay()];
}

export default function TeacherDashboard() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const teacherId = user?.id;

  /* ---------------- Active semester ---------------- */
  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, start_date, end_date")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });
  const semesterId = semester?.id ?? null;

  /* ---------------- Teacher loads (subjects + groups) ---------------- */
  const { data: loads, isLoading: loadsLoading } = useQuery({
    queryKey: ["teacher-loads", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(
          "id, hours_per_week, subject:subjects(id,name,code), group:groups(id,name)"
        )
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  /* ---------------- Today's schedule ---------------- */
  const weekdayKey = todayWeekdayKey();
  const { data: schedule, isLoading: scheduleLoading } = useQuery({
    queryKey: ["teacher-today-schedule", teacherId, semesterId, weekdayKey],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_lessons")
        .select(
          `id, lesson_kind,
           subject:subjects(id, name, code),
           group:groups(id, name),
           classroom:classrooms(id, name),
           time_slot:time_slots(id, slot_index, start_time, end_time)`
        )
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .eq("weekday", weekdayKey as never);
      if (error) throw error;
      return (data ?? []).sort((a: any, b: any) => {
        return (a.time_slot?.start_time ?? "").localeCompare(
          b.time_slot?.start_time ?? ""
        );
      });
    },
  });

  /* ---------------- Homework awaiting review ---------------- */
  const { data: homework, isLoading: hwLoading } = useQuery({
    queryKey: ["teacher-homework", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("homework_assignments")
        .select(
          "id, title, due_date, status, group:groups(name), subject:subjects(name)"
        )
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .order("due_date", { ascending: true })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  /* ---------------- Quizzes ---------------- */
  const { data: quizzes, isLoading: quizzesLoading } = useQuery({
    queryKey: ["teacher-quizzes", teacherId],
    enabled: !!teacherId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, created_at")
        .eq("created_by", teacherId!)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });

  /* ---------------- Aggregated stats ---------------- */
  const stats = useMemo(() => {
    const subjectIds = new Set((loads ?? []).map((l: any) => l.subject?.id));
    const groupIds = new Set((loads ?? []).map((l: any) => l.group?.id));
    const totalHours = (loads ?? []).reduce(
      (acc: number, l: any) => acc + (l.hours_per_week ?? 0),
      0
    );
    return {
      subjects: subjectIds.size,
      groups: groupIds.size,
      hours: totalHours,
      lessonsToday: schedule?.length ?? 0,
    };
  }, [loads, schedule]);

  const greeting = profile?.first_name
    ? `${t("dashboard.welcome", "Хуш омадед")}, ${profile.first_name}`
    : t("dashboard.welcome", "Хуш омадед");

  return (
    <LinearShell
      role="teacher"
      title={greeting}
      subtitle={
        semester
          ? `${semester.type === "autumn" ? "Семестри тирамоҳ" : semester.type === "spring" ? "Семестри баҳор" : "Семестри тобистон"} · ${format(new Date(), "EEEE, d MMMM yyyy")}`
          : format(new Date(), "EEEE, d MMMM yyyy")
      }
      actions={
        <Link to="/teacher/quizzes/new" className="ln-btn ln-btn-primary">
          <Sparkles className="h-3.5 w-3.5" />
          AI Quiz
        </Link>
      }
    >
      {/* ── Stats row ─────────────────────────────────────── */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <LinearStat
          label={t("teacher.stats.subjects", "Фанҳо")}
          value={stats.subjects}
          icon={BookOpen}
          loading={loadsLoading}
        />
        <LinearStat
          label={t("teacher.stats.groups", "Гурӯҳҳо")}
          value={stats.groups}
          icon={Users}
          loading={loadsLoading}
        />
        <LinearStat
          label={t("teacher.stats.hours", "Соат / ҳафта")}
          value={stats.hours}
          icon={CalendarClock}
          loading={loadsLoading}
        />
        <LinearStat
          label={t("teacher.stats.today", "Дарсҳои имрӯз")}
          value={stats.lessonsToday}
          icon={LayoutGrid}
          loading={scheduleLoading}
        />
      </section>

      {/* ── Two-column grid ────────────────────────────────── */}
      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Today's schedule */}
        <LinearCard padding="none" className="lg:col-span-2">
          <LinearCardHeader
            title={t("teacher.schedule.today", "Ҷадвали имрӯз")}
            description={
              schedule && schedule.length > 0
                ? `${schedule.length} ${t("teacher.lessons", "дарс")}`
                : undefined
            }
            action={
              <Link to="/schedule" className="ln-btn ln-btn-ghost">
                {t("common.view_all", "Ҳама")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {scheduleLoading ? (
            <div className="px-4 py-6 text-[12px] ln-text-muted">
              {t("common.loading", "Боргузорӣ...")}
            </div>
          ) : !schedule || schedule.length === 0 ? (
            <LinearEmpty
              icon={CalendarClock}
              title={t("teacher.schedule.empty", "Имрӯз дарс нест")}
              description={t(
                "teacher.schedule.empty_desc",
                "Барои ин рӯз ягон дарс таъин нашудааст."
              )}
            />
          ) : (
            <div>
              {schedule.map((lesson: any) => {
                const ts = lesson.time_slot;
                const time = ts
                  ? `${ts.start_time?.slice(0, 5)} – ${ts.end_time?.slice(0, 5)}`
                  : "—";
                return (
                  <LinearListRow
                    key={lesson.id}
                    leading={
                      <div className="flex h-8 w-14 items-center justify-center rounded-md bg-[hsl(var(--ln-accent-soft))] text-[11px] font-medium text-[hsl(var(--ln-accent))] ln-mono">
                        {ts?.start_time?.slice(0, 5) ?? "—"}
                      </div>
                    }
                    title={lesson.subject?.name ?? "—"}
                    subtitle={
                      <span className="flex items-center gap-2">
                        <span>{lesson.group?.name ?? "—"}</span>
                        <span>·</span>
                        <span>
                          {t("teacher.room", "Хона")}{" "}
                          {lesson.classroom?.name ?? "—"}
                        </span>
                        <span>·</span>
                        <span className="capitalize">{lesson.lesson_kind}</span>
                      </span>
                    }
                    trailing={time}
                  />
                );
              })}
            </div>
          )}
        </LinearCard>

        {/* Quick links */}
        <LinearCard padding="none">
          <LinearCardHeader title={t("teacher.quick", "Дастрасии тез")} />
          <div className="grid grid-cols-2 gap-2 p-3">
            {[
              { icon: BookOpen, label: t("nav.journal", "Журнал"), to: "/journal" },
              { icon: Star, label: t("nav.ratings", "Рейтинг"), to: "/ratings" },
              { icon: ClipboardList, label: t("nav.exams", "Имтиҳон"), to: "/exams" },
              { icon: FileText, label: t("nav.homework", "Вазифа"), to: "/homework" },
              { icon: GraduationCap, label: t("nav.syllabus", "Силлабус"), to: "/syllabus" },
              { icon: Sparkles, label: "AI Quiz", to: "/teacher/quizzes" },
            ].map((q) => (
              <Link
                key={q.to}
                to={q.to}
                className="flex items-center gap-2 rounded-md border ln-divider px-3 py-2.5 text-[12px] font-medium text-[hsl(var(--ln-text))] transition-colors hover:bg-[hsl(var(--ln-surface-2))]"
              >
                <q.icon className="h-3.5 w-3.5 ln-text-muted" strokeWidth={1.75} />
                <span className="truncate">{q.label}</span>
              </Link>
            ))}
          </div>
        </LinearCard>
      </section>

      {/* ── Lower row: homework + quizzes ──────────────────── */}
      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Homework */}
        <LinearCard padding="none">
          <LinearCardHeader
            title={t("teacher.homework.title", "Вазифаҳои хонагӣ")}
            description={t("teacher.homework.desc", "Аз рӯи мӯҳлати таҳвил")}
            action={
              <Link to="/homework" className="ln-btn ln-btn-ghost">
                {t("common.view_all", "Ҳама")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {hwLoading ? (
            <div className="px-4 py-6 text-[12px] ln-text-muted">
              {t("common.loading", "Боргузорӣ...")}
            </div>
          ) : !homework || homework.length === 0 ? (
            <LinearEmpty
              icon={FileText}
              title={t("teacher.homework.empty", "Вазифа нест")}
            />
          ) : (
            <div>
              {homework.map((hw: any) => {
                const due = new Date(hw.due_date);
                const overdue = due < new Date();
                return (
                  <LinearListRow
                    key={hw.id}
                    title={hw.title}
                    subtitle={
                      <>
                        {hw.subject?.name ?? "—"} · {hw.group?.name ?? "—"}
                      </>
                    }
                    trailing={
                      <span
                        className={
                          overdue
                            ? "ln-chip ln-chip-danger"
                            : "ln-chip ln-chip-info"
                        }
                      >
                        {format(due, "d MMM")}
                      </span>
                    }
                  />
                );
              })}
            </div>
          )}
        </LinearCard>

        {/* Quizzes */}
        <LinearCard padding="none">
          <LinearCardHeader
            title={t("teacher.quizzes.title", "Тестҳои AI")}
            description={t("teacher.quizzes.desc", "Охирин тестҳои тавлидшуда")}
            action={
              <Link to="/teacher/quizzes" className="ln-btn ln-btn-ghost">
                {t("common.view_all", "Ҳама")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {quizzesLoading ? (
            <div className="px-4 py-6 text-[12px] ln-text-muted">
              {t("common.loading", "Боргузорӣ...")}
            </div>
          ) : !quizzes || quizzes.length === 0 ? (
            <LinearEmpty
              icon={Sparkles}
              title={t("teacher.quizzes.empty", "Ҳанӯз тест нест")}
              description={t(
                "teacher.quizzes.empty_desc",
                "Аз PDF тести нав созед."
              )}
            />
          ) : (
            <div>
              {quizzes.map((q: any) => (
                <LinearListRow
                  key={q.id}
                  title={q.title}
                  subtitle={format(new Date(q.created_at), "d MMM yyyy")}
                  trailing={
                    <span
                      className={
                        q.status === "published"
                          ? "ln-chip ln-chip-success"
                          : q.status === "ready"
                            ? "ln-chip ln-chip-accent"
                            : q.status === "failed"
                              ? "ln-chip ln-chip-danger"
                              : "ln-chip"
                      }
                    >
                      {q.status}
                    </span>
                  }
                  onClick={() =>
                    (window.location.href = `/teacher/quizzes/${q.id}`)
                  }
                />
              ))}
            </div>
          )}
        </LinearCard>
      </section>
    </LinearShell>
  );
}
