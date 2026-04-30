import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays } from "lucide-react";

const WEEKDAYS = [
  { key: "monday", label: "Душанбе" },
  { key: "tuesday", label: "Сешанбе" },
  { key: "wednesday", label: "Чоршанбе" },
  { key: "thursday", label: "Панҷшанбе" },
  { key: "friday", label: "Ҷумъа" },
  { key: "saturday", label: "Шанбе" },
];

export default function TeacherSchedulePage() {
  const { user } = useAuth();

  const { data: lessons = [] } = useQuery({
    queryKey: ["teacher-schedule-page", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, lesson_kind, subject:subjects(name_tg), group:groups(name), classroom:classrooms(building, number), time_slot:time_slots(start_time, end_time, slot_number)")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Ҷадвали ҳафтавӣ</h2>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {WEEKDAYS.map((d) => {
          const dayLessons = (lessons as any[])
            .filter((l) => l.weekday === d.key)
            .sort((a, b) => (a.time_slot?.start_time ?? "").localeCompare(b.time_slot?.start_time ?? ""));
          return (
            <Card key={d.key} className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">{d.label}</h3>
                <Badge variant="outline">{dayLessons.length}</Badge>
              </div>
              {dayLessons.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">Дарс нест</p>
              ) : (
                <div className="space-y-2">
                  {dayLessons.map((l) => (
                    <div key={l.id} className="flex items-center gap-3 p-2 rounded-md bg-muted/30">
                      <div className="text-xs font-mono font-bold text-primary w-12">{l.time_slot?.start_time?.slice(0, 5)}</div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{l.subject?.name_tg}</p>
                        <p className="text-xs text-muted-foreground">{l.group?.name} · {l.classroom ? `${l.classroom.building ?? ""} ${l.classroom.number ?? ""}`.trim() : "—"} · {l.lesson_kind}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
