import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CalendarDays, BookOpen } from "lucide-react";
import { InnovativeScheduleView } from "@/components/schedule/InnovativeScheduleView";
import { useCuratorGroup } from "./useCuratorGroup";
import { formatTeacher, useCurrentSemester, useCuratorSubjects } from "./curatorData";

const WEEKDAYS = [
  { key: "mon", label: "Душанбе" },
  { key: "tue", label: "Сешанбе" },
  { key: "wed", label: "Чоршанбе" },
  { key: "thu", label: "Панҷшанбе" },
  { key: "fri", label: "Ҷумъа" },
  { key: "sat", label: "Шанбе" },
];

export default function CuratorSchedulePage() {
  const { groupId, group, loading } = useCuratorGroup();
  const semesterQuery = useCurrentSemester("curator-schedule-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const subjects = subjectsQuery.data ?? [];

  const slotsQuery = useQuery({
    queryKey: ["curator-time-slots"],
    queryFn: async () => {
      const { data, error } = await supabase.from("time_slots").select("*").order("slot_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonsQuery = useQuery({
    queryKey: ["curator-schedule", groupId, semester?.id],
    enabled: !!groupId && !!semester,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_lessons")
        .select(`
          id, weekday, lesson_kind, time_slot_id,
          teacher_id, classroom_id,
          subject:subjects(name_tg),
          teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name),
          classroom:classrooms(building, number)
        `)
        .eq("group_id", groupId!)
        .eq("semester_id", semester!.id)
        .order("weekday")
        .order("time_slot_id");
      if (error) throw error;
      return data ?? [];
    },
  });

  const slots = slotsQuery.data ?? [];
  const savedLessons = lessonsQuery.data ?? [];

  const displayLessons = useMemo(() => {
    if (savedLessons.length > 0 || slots.length === 0) return savedLessons as any[];
    const generated: any[] = [];
    let cursor = 0;
    subjects.forEach((subject) => {
      const sessions = Math.max(1, Math.min(Number(subject.hours_per_week ?? 2), 4));
      for (let i = 0; i < sessions; i += 1) {
        const day = WEEKDAYS[cursor % 5];
        const slot = slots[Math.floor(cursor / 5) % slots.length];
        generated.push({
          id: `load-${subject.id}-${i}`,
          weekday: day.key,
          time_slot_id: slot.id,
          lesson_kind: "practice",
          subject: { name_tg: subject.name_tg },
          teacher: subject.teacher,
          classroom: null,
          isDerived: true,
        });
        cursor += 1;
      }
    });
    return generated;
  }, [savedLessons, slots, subjects]);

  const days = useMemo(() => {
    const slotMap = new Map(slots.map((s: any) => [s.id, s]));
    return WEEKDAYS.map((d) => ({
      name: d.label,
      lessons: displayLessons
        .filter((l: any) => l.weekday === d.key)
        .map((l: any) => {
          const slot = slotMap.get(l.time_slot_id);
          return {
            id: l.id,
            subject_name: l.subject?.name_tg ?? "—",
            teacher_name: formatTeacher(l.teacher),
            room_number: l.classroom ? `${l.classroom.building}-${l.classroom.number}` : "TBD",
            building: l.classroom?.building ?? "—",
            start_time: slot ? String(slot.start_time).slice(0, 5) : "",
            end_time: slot ? String(slot.end_time).slice(0, 5) : "",
            type: l.lesson_kind ?? "lecture",
          };
        }),
    }));
  }, [displayLessons, slots]);

  const isLoading = loading || semesterQuery.isLoading || slotsQuery.isLoading || lessonsQuery.isLoading || subjectsQuery.isLoading;
  const error = semesterQuery.error || slotsQuery.error || lessonsQuery.error || subjectsQuery.error;
  const isDerived = savedLessons.length === 0 && displayLessons.length > 0;

  if (loading) {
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
        <CalendarDays className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ таъин нашудааст.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали ҳафтаина</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ҷадвали расмии гурӯҳи {group?.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
            <BookOpen className="h-3 w-3" />{subjects.length} фан
          </span>
          {isDerived && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "1px solid hsl(38 84% 38% / 0.25)" }}>
              Аз сарборӣ
            </span>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Ҷадвал гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 16 }}>
          <div className="h-6 w-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
        </div>
      ) : slots.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 16 }}>
          <CalendarDays className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вақтҳои дарсӣ ёфт нашуд</p>
        </div>
      ) : displayLessons.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 16 }}>
          <CalendarDays className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Барои ин гурӯҳ ҷадвал ёфт нашуд</p>
        </div>
      ) : (
        <InnovativeScheduleView days={days} />
      )}
    </div>
  );
}
