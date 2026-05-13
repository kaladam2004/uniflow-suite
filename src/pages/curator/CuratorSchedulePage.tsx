import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PremiumCard } from "@/components/ui/PremiumCard";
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

  if (loading) return <div className="p-8 text-sm text-slate-400 font-bold">Боргузорӣ...</div>;
  if (!groupId) return (
    <div className="py-24 text-center">
      <CalendarDays className="h-16 w-16 mx-auto mb-4 text-slate-200" />
      <p className="text-slate-400 font-bold">Гурӯҳ таъин нашудааст.</p>
    </div>
  );

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Куратор · {group?.name}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Ҷадвали ҳафтаина
          </h1>
          <p className="text-slate-400 font-bold text-lg">Ҷадвали расмии гурӯҳ</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="bg-primary/10 text-primary border-none font-black rounded-lg">{subjects.length} фан</Badge>
          {isDerived && <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold rounded-lg">Аз сарборӣ</Badge>}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Ҷадвал гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : slots.length === 0 ? (
          <div className="p-16 text-center">
            <CalendarDays className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Вақтҳои дарсӣ ёфт нашуд</p>
          </div>
        ) : displayLessons.length === 0 ? (
          <div className="p-16 text-center">
            <CalendarDays className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Барои ин гурӯҳ ҷадвал ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-28">Вақт</th>
                  {WEEKDAYS.map((d) => (
                    <th key={d.key} className="px-3 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">{d.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slots.map((slot: any) => (
                  <tr key={slot.id}>
                    <td className="px-4 py-3 align-top">
                      <div className="text-xs font-black text-slate-900">{slot.slot_number}</div>
                      <div className="text-[11px] text-slate-400 font-mono font-bold">{String(slot.start_time).slice(0,5)}–{String(slot.end_time).slice(0,5)}</div>
                    </td>
                    {WEEKDAYS.map((d) => {
                      const items = cell(d.key, slot.id);
                      return (
                        <td key={d.key} className="px-2 py-2 align-top min-w-[140px]">
                          {items.length === 0 ? <div className="text-xs text-slate-200 font-black">—</div> : items.map((l: any) => (
                            <div key={l.id} className={`p-2.5 rounded-xl border-l-4 ${KIND_COLOR[l.lesson_kind] ?? "border-l-slate-200 bg-slate-50"} mb-1.5`}>
                              <div className="text-xs font-black text-slate-900 leading-snug">{l.subject?.name_tg}</div>
                              <div className="text-[10px] text-slate-500 font-bold mt-0.5">{formatTeacher(l.teacher)}</div>
                              {l.classroom && (
                                <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 font-bold">
                                  <MapPin className="h-2.5 w-2.5" />
                                  {l.classroom.building}-{l.classroom.number}
                                </div>
                              )}
                              {l.isDerived && <div className="text-[10px] text-amber-500 font-bold mt-1">аз сарборӣ</div>}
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
      </PremiumCard>
    </div>
  );
}
