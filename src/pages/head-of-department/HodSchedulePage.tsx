import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const WEEKDAYS = [
  { key: "monday", label: "Душанбе" },
  { key: "tuesday", label: "Сешанбе" },
  { key: "wednesday", label: "Чоршанбе" },
  { key: "thursday", label: "Панҷшанбе" },
  { key: "friday", label: "Ҷумъа" },
  { key: "saturday", label: "Шанбе" },
];

export default function HodSchedulePage() {
  const { user } = useAuth();
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("all");

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-schedule", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id, faculty_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  const { data: semester } = useQuery({
    queryKey: ["active-semester-hod-schedule"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-schedule-teachers", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, profile:profiles(first_name, last_name)")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const teacherIds = (teachers as any[]).map((t) => t.user_id);

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ["hod-schedule-lessons", headRole?.department_id, semester?.id, teacherIds.join(",")],
    enabled: !!semester && teacherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_lessons")
        .select(
          "id, weekday, lesson_kind, week_type, teacher_id, subject:subjects(name), group:groups(name), classroom:classrooms(name), time_slot:time_slots(start_time, end_time, slot_index)"
        )
        .eq("semester_id", semester!.id)
        .in("teacher_id", teacherIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered =
    selectedTeacherId === "all"
      ? (lessons as any[])
      : (lessons as any[]).filter((l) => l.teacher_id === selectedTeacherId);

  const getTeacherName = (id: string) => {
    const t = (teachers as any[]).find((t) => t.user_id === id);
    if (!t) return id;
    return `${t.profile?.first_name ?? ""} ${t.profile?.last_name ?? ""}`.trim();
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Ҷадвали кафедра</h1>
            <p className="text-sm text-muted-foreground">
              Ҷадвали ҳамаи омӯзгорони кафедра
            </p>
          </div>
        </div>
        <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue placeholder="Ҳама омӯзгорон" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама омӯзгорон</SelectItem>
            {(teachers as any[]).map((t) => (
              <SelectItem key={t.user_id} value={t.user_id}>
                {`${t.profile?.first_name ?? ""} ${t.profile?.last_name ?? ""}`.trim() || t.user_id}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="text-center text-sm text-muted-foreground py-12">
          Боргузорӣ...
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <CalendarDays className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Дарс ёфт нашуд</p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {WEEKDAYS.map((day) => {
            const dayLessons = filtered
              .filter((l) => l.weekday === day.key)
              .sort((a: any, b: any) =>
                (a.time_slot?.start_time ?? "").localeCompare(
                  b.time_slot?.start_time ?? ""
                )
              );
            return (
              <Card key={day.key} className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{day.label}</h3>
                  <Badge variant="outline">{dayLessons.length}</Badge>
                </div>
                {dayLessons.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">
                    Дарс нест
                  </p>
                ) : (
                  <div className="space-y-2">
                    {dayLessons.map((lesson: any) => {
                      const ts = lesson.time_slot;
                      const time = ts
                        ? `${ts.start_time?.slice(0, 5)}–${ts.end_time?.slice(0, 5)}`
                        : "—";
                      return (
                        <div
                          key={lesson.id}
                          className="flex items-start gap-3 rounded-md border p-2.5 text-sm"
                        >
                          <span className="min-w-[80px] font-mono text-xs text-muted-foreground pt-0.5">
                            {time}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">
                              {lesson.subject?.name ?? "—"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {lesson.group?.name ?? "—"} ·{" "}
                              {lesson.classroom?.name ?? "—"} ·{" "}
                              <span className="capitalize">
                                {lesson.lesson_kind}
                              </span>
                            </p>
                            {selectedTeacherId === "all" && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {getTeacherName(lesson.teacher_id)}
                              </p>
                            )}
                          </div>
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {lesson.week_type === "both"
                              ? "Ҳар ҳ."
                              : lesson.week_type === "odd"
                                ? "Тоқ"
                                : "Ҷуфт"}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
