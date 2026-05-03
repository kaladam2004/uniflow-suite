import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import React from "react";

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

  const { data: activeSemester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, is_current")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ["teacher-schedule-page", user?.id, activeSemester?.id],
    enabled: !!user && !!activeSemester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, lesson_kind, subject:subjects(name_tg), group:groups(name), classroom:classrooms(building, number), time_slot:time_slots(start_time, end_time, slot_number)")
        .eq("teacher_id", user!.id)
        .eq("semester_id", activeSemester!.id);
      return data ?? [];
    },
  });

  const { data: slots = [] } = useQuery({
    queryKey: ["time-slots"],
    queryFn: async () => {
      const { data } = await supabase
        .from("time_slots")
        .select("*")
        .order("slot_number");
      return data ?? [];
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getLessonForSlot = (dayKey: string, slotId: string) => {
    return lessons.filter(l => l.weekday === dayKey && l.time_slot_id === slotId);
  };

  const getLessonKindColor = (kind: string) => {
    switch (kind?.toLowerCase()) {
      case "lecture": return "bg-blue-500/10 text-blue-600 border-blue-200";
      case "seminar": return "bg-emerald-500/10 text-emerald-600 border-emerald-200";
      case "lab":     return "bg-rose-500/10 text-rose-600 border-rose-200";
      default:        return "bg-slate-500/10 text-slate-600 border-slate-200";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CalendarDays className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Ҷадвали ҳафтавӣ</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Нақшаи дарсҳои шумо барои нимсолаи ҷорӣ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-background">
            {activeSemester?.type === "autumn" ? "Тирамоҳӣ" : "Баҳорӣ"}
          </Badge>
          <Badge className="bg-primary shadow-sm px-3 py-1">
            {lessons.length} дарс дар ҳафта
          </Badge>
        </div>
      </div>

      <div className="overflow-x-auto pb-4 -mx-4 px-4 md:mx-0 md:px-0">
        <div className="min-w-[800px] grid grid-cols-[100px_repeat(6,1fr)] gap-4">
          {/* Header Row */}
          <div className="bg-muted/50 rounded-lg p-2 flex items-center justify-center font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Вақт
          </div>
          {WEEKDAYS.map(day => (
            <div key={day.key} className="bg-muted/50 rounded-lg p-2 text-center font-bold text-xs uppercase tracking-wider text-muted-foreground">
              {day.label}
            </div>
          ))}

          {/* Grid Rows */}
          {slots.map(slot => (
            <React.Fragment key={slot.id}>
              {/* Time Column */}
              <div className="flex flex-col items-center justify-center p-3 bg-background border rounded-xl shadow-sm">
                <span className="text-lg font-bold text-primary">{slot.slot_number}</span>
                <span className="text-[10px] font-medium text-muted-foreground mt-1">
                  {slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}
                </span>
              </div>

              {/* Day Columns */}
              {WEEKDAYS.map(day => {
                const dayLessons = getLessonForSlot(day.key, slot.id);
                return (
                  <div key={`${day.key}-${slot.id}`} className="min-h-[100px]">
                    {dayLessons.length > 0 ? (
                      dayLessons.map(l => (
                        <div key={l.id} className="h-full">
                          <Card className="h-full p-3 border-l-4 border-l-primary hover:shadow-md transition-all cursor-default group">
                            <div className="flex flex-col h-full justify-between gap-2">
                              <div>
                                <Badge className={cn("text-[9px] mb-2 font-bold uppercase tracking-tighter", getLessonKindColor(l.lesson_kind))}>
                                  {l.lesson_kind}
                                </Badge>
                                <h4 className="text-xs font-bold leading-tight group-hover:text-primary transition-colors">
                                  {l.subject?.name_tg}
                                </h4>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                  <Users className="h-3 w-3" />
                                  <span className="font-medium">{l.group?.name}</span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                  <div className="h-3 w-3 rounded-full bg-accent/20 flex items-center justify-center text-[8px] font-bold text-accent-foreground">
                                    №
                                  </div>
                                  <span>{l.classroom ? `${l.classroom.building} ${l.classroom.number}` : "—"}</span>
                                </div>
                              </div>
                            </div>
                          </Card>
                        </div>
                      ))
                    ) : (
                      <div className="h-full border border-dashed rounded-xl flex items-center justify-center opacity-20">
                        <span className="text-[10px] font-medium italic">Озод</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
