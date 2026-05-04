import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { CalendarDays, MapPin } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";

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

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });

  const { data: slots = [] } = useQuery({
    queryKey: ["time-slots"],
    queryFn: async () => (await supabase.from("time_slots").select("*").order("slot_number")).data ?? [],
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ["curator-schedule", groupId, semester?.id],
    enabled: !!groupId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`
          id, weekday, lesson_kind, time_slot_id,
          teacher_id, classroom_id,
          subject:subjects(name_tg),
          teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name),
          classroom:classrooms(building, number)
        `)
        .eq("group_id", groupId!)
        .eq("semester_id", semester!.id);
      return data ?? [];
    },
  });

  const cell = (day: string, slot: string) => lessons.filter((l: any) => l.weekday === day && l.time_slot_id === slot);

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CalendarDays className="h-6 w-6 text-primary" />
          Ҷадвали ҳафтаинаи {group?.name}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Танҳо хондан</p>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-muted/40">
              <th className="px-3 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider w-32">Вақт</th>
              {WEEKDAYS.map((d) => (
                <th key={d.key} className="px-3 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">{d.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.length === 0 ? (
              <tr><td colSpan={WEEKDAYS.length + 1} className="px-3 py-10 text-center text-muted-foreground">Вақтҳои дарсӣ ёфт нашуд</td></tr>
            ) : slots.map((slot: any) => (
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
                          <div className="text-xs font-semibold">{l.subject?.name_tg}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            {l.teacher ? `${l.teacher.last_name ?? ""} ${l.teacher.first_name?.[0] ?? ""}.` : "Омӯзгор —"}
                          </div>
                          {l.classroom && (
                            <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <MapPin className="h-2.5 w-2.5" />
                              {l.classroom.building}-{l.classroom.number}
                            </div>
                          )}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
