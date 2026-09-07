import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, CalendarX2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const WEEKDAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const WEEKDAY_LABEL: Record<string, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе", sun: "Якшанбе",
};

interface ScheduleLesson {
  id: string;
  weekday: string;
  lesson_kind: string | null;
  slot: { start_time: string; end_time: string; slot_number: number } | null;
  subject: { name_tg: string } | null;
  teacher: { first_name: string | null; last_name: string | null } | null;
  classroom: { building: string | null; number: string | null } | null;
}

export default function StudentSchedulePage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const { data: semester } = useQuery({
    queryKey: ["ssp-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  const { data: student } = useQuery({
    queryKey: ["ssp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("group_id, group:groups(name)").eq("user_id", user!.id).is("deleted_at", null).maybeSingle()).data,
  });
  const groupId = student?.group_id;

  const { data: lessons = [], isLoading } = useQuery<ScheduleLesson[]>({
    queryKey: ["ssp-lessons", groupId, semesterId],
    enabled: !!groupId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(
          "id, weekday, lesson_kind, slot:time_slots(start_time, end_time, slot_number), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name), classroom:classrooms(building, number)"
        )
        .eq("group_id", groupId!)
        .eq("semester_id", semesterId!);
      return (data ?? []) as unknown as ScheduleLesson[];
    },
  });

  // Only the weekdays and hours this group actually meets in — never a
  // blanket 8:00-17:50 grid padded with slots the group never uses.
  const days = useMemo(() => {
    const byDay = new Map<string, ScheduleLesson[]>();
    lessons.forEach((l) => {
      if (!byDay.has(l.weekday)) byDay.set(l.weekday, []);
      byDay.get(l.weekday)!.push(l);
    });
    return WEEKDAY_ORDER
      .filter((wd) => byDay.has(wd))
      .map((wd) => ({
        weekday: wd,
        lessons: byDay.get(wd)!.slice().sort((a, b) => (a.slot?.start_time ?? "").localeCompare(b.slot?.start_time ?? "")),
      }));
  }, [lessons]);

  const kindBadge = (kind: string | null) =>
    kind === "lab" ? "nx-badge-rose" : kind === "seminar" ? "nx-badge-emerald" : "nx-badge-indigo";
  const kindLabel = (kind: string | null) =>
    kind === "lab" ? t("dashboard.lessonLab") : kind === "seminar" ? t("dashboard.lessonSeminar") : t("dashboard.lessonLecture");

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-indigo flex items-center justify-center">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Ҷадвали дарсҳо
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {(student as any)?.group?.name ? `Гурӯҳи ${(student as any).group.name}` : "Ҷадвали ҳафтаинаи шумо"}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="nx-card p-5 h-48 animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
          ))}
        </div>
      ) : days.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <CalendarX2 className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
            Барои семестри ҷорӣ ҷадвали дарсӣ ҳанӯз тартиб дода нашудааст
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {days.map((day, di) => (
            <div key={day.weekday} className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: `${di * 60}ms` }}>
              <div
                className="px-4 py-3 flex items-center justify-between"
                style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
              >
                <p className="text-[12px] font-black uppercase tracking-wide" style={{ color: "hsl(var(--nx-t1))" }}>
                  {WEEKDAY_LABEL[day.weekday]}
                </p>
                <span className="text-[10px] font-bold" style={{ color: "hsl(var(--nx-t4))" }}>{day.lessons.length} дарс</span>
              </div>
              <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
                {day.lessons.map((lesson) => (
                  <div key={lesson.id} className="flex items-start gap-3 p-3.5" style={{ borderColor: "hsl(var(--nx-line))" }}>
                    <div className="flex flex-col items-center flex-shrink-0 w-11">
                      <span className="font-black text-[12px]" style={{ color: "hsl(var(--nx-t1))" }}>
                        {lesson.slot?.start_time?.slice(0, 5)}
                      </span>
                      <span className="text-[9px] font-bold" style={{ color: "hsl(var(--nx-t4))" }}>
                        {lesson.slot?.end_time?.slice(0, 5)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[12px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>
                        {lesson.subject?.name_tg ?? "—"}
                      </p>
                      <p className="text-[10px] truncate" style={{ color: "hsl(var(--nx-t3))" }}>
                        {lesson.teacher ? `${lesson.teacher.last_name ?? ""} ${lesson.teacher.first_name ?? ""}`.trim() : "—"}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className={cn("nx-badge", kindBadge(lesson.lesson_kind))}>{kindLabel(lesson.lesson_kind)}</span>
                        {lesson.classroom && (
                          <span className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: "hsl(var(--nx-t3))" }}>
                            <MapPin className="h-3 w-3" />
                            {lesson.classroom.building}-{lesson.classroom.number}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
