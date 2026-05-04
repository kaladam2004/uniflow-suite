import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CalendarDays, MapPin } from "lucide-react";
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

const KIND_COLOR: Record<string, string> = {
  lecture: "border-l-primary bg-primary/5",
  seminar: "border-l-secondary bg-secondary/5",
  lab: "border-l-destructive bg-destructive/5",
  practice: "border-l-accent bg-accent/10",
};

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

  const cell = (day: string, slot: string) => displayLessons.filter((l: any) => l.weekday === day && l.time_slot_id === slot);
  const isLoading = loading || semesterQuery.isLoading || slotsQuery.isLoading || lessonsQuery.isLoading || subjectsQuery.isLoading;
  const error = semesterQuery.error || slotsQuery.error || lessonsQuery.error || subjectsQuery.error;
  const isDerived = savedLessons.length === 0 && displayLessons.length > 0;

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            Ҷадвали ҳафтаинаи {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Ҷадвали расмӣ; агар сабт нашуда бошад, аз сарбории омӯзгорон сохта мешавад</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{subjects.length} фан</Badge>
          {isDerived && <Badge variant="outline">Намоиши аз сарборӣ</Badge>}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Ҷадвал гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Боркунӣ...</div>
        ) : slots.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Вақтҳои дарсӣ ёфт нашуд</div>
        ) : displayLessons.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Барои ин гурӯҳ ҷадвал ё сарбории фанҳо ёфт нашуд</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm border-collapse">
              <thead>
                <tr className="bg-muted/40">
                  <th className="px-3 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider w-32">Вақт</th>
                  {WEEKDAYS.map((d) => (
                    <th key={d.key} className="px-3 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">{d.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slots.map((slot: any) => (
                  <tr key={slot.id} className="border-t">
                    <td className="px-3 py-3 align-top">
                      <div className="text-xs font-bold">{slot.slot_number}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">{String(slot.start_time).slice(0,5)}–{String(slot.end_time).slice(0,5)}</div>
                    </td>
                    {WEEKDAYS.map((d) => {
                      const items = cell(d.key, slot.id);
                      return (
                        <td key={d.key} className="px-2 py-2 align-top min-w-[140px]">
                          {items.length === 0 ? <div className="text-xs text-muted-foreground/50">—</div> : items.map((l: any) => (
                            <div key={l.id} className={`p-2 rounded-md border-l-4 ${KIND_COLOR[l.lesson_kind] ?? "border-l-muted bg-muted/40"} mb-1.5`}>
                              <div className="text-xs font-semibold leading-snug">{l.subject?.name_tg}</div>
                              <div className="text-[10px] text-muted-foreground mt-0.5">{formatTeacher(l.teacher)}</div>
                              {l.classroom && (
                                <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-2.5 w-2.5" />
                                  {l.classroom.building}-{l.classroom.number}
                                </div>
                              )}
                              {l.isDerived && <div className="text-[10px] text-muted-foreground mt-1">аз сарборӣ</div>}
                            </div>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
