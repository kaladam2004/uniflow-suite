import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addWeeks, subWeeks, startOfWeek, addDays, format, isSameDay } from "date-fns";
import {
  ChevronLeft, ChevronRight, Clock, MapPin, Users, BookOpen, GraduationCap, FlaskConical, User
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const WEEKDAYS = [
  { key: "mon", label: "Душанбе",   short: "Дш" },
  { key: "tue", label: "Сешанбе",   short: "Сш" },
  { key: "wed", label: "Чоршанбе",  short: "Чш" },
  { key: "thu", label: "Панҷшанбе", short: "Пш" },
  { key: "fri", label: "Ҷумъа",     short: "Ҷм" },
  { key: "sat", label: "Шанбе",     short: "Шб" },
];
const DOW_TO_KEY = ["sun","mon","tue","wed","thu","fri","sat"];

const KIND: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  lecture:  { label: "Лексия",      color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)", icon: BookOpen },
  seminar:  { label: "Семинар",     color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", icon: GraduationCap },
  lab:      { label: "Лаборатория", color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)", icon: FlaskConical },
  practice: { label: "Амалӣ",       color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)", icon: GraduationCap },
};

export default function StudentSchedulePage() {
  const { user } = useAuth();
  const [view, setView] = useState<"week" | "day">("week");
  const [anchor, setAnchor] = useState(new Date());

  const weekStart = startOfWeek(anchor, { weekStartsOn: 1 });
  const weekDays = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const today = new Date();

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });

  const { data: slots = [] } = useQuery({
    queryKey: ["time-slots"],
    queryFn: async () => (await supabase.from("time_slots").select("*").order("slot_number")).data ?? [],
  });

  const { data: student } = useQuery({
    queryKey: ["ssp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("group_id, group:groups(name)").eq("user_id", user!.id).is("deleted_at", null).maybeSingle()).data,
  });
  const groupId = student?.group_id;

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ["student-week-schedule", groupId, semester?.id],
    enabled: !!groupId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`
          id, weekday, lesson_kind, time_slot_id,
          subject:subjects(name_tg, code),
          teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name),
          classroom:classrooms(building, number),
          slot:time_slots(start_time, end_time, slot_number)
        `)
        .eq("group_id", groupId!)
        .eq("semester_id", semester!.id);
      return data ?? [];
    },
  });

  const cell = (dayKey: string, slotId: string) => lessons.filter((l: any) => l.weekday === dayKey && l.time_slot_id === slotId);
  const visibleDays = view === "day"
    ? WEEKDAYS.filter(d => d.key === DOW_TO_KEY[anchor.getDay()])
    : WEEKDAYS;

  // Compute the continuous range of slots actually used by this student
  const activeSlots = useMemo(() => {
    if (!slots.length) return [];
    if (!lessons.length) return slots;
    
    const usedSlotNumbers = lessons.map(l => l.slot?.slot_number).filter(Boolean) as number[];
    if (!usedSlotNumbers.length) return slots;

    const minSlot = Math.min(...usedSlotNumbers);
    const maxSlot = Math.max(...usedSlotNumbers);

    // University shifts are typically 5 hours long.
    // Shift 1: slots 1 to 5. Shift 2: slots 6 to 10.
    const expectedShiftStart = minSlot >= 6 ? 6 : 1;
    const expectedShiftEnd = expectedShiftStart + 4;

    const finalStart = Math.min(expectedShiftStart, minSlot);
    const finalEnd = Math.max(expectedShiftEnd, maxSlot);

    return slots.filter((s: any) => s.slot_number >= finalStart && s.slot_number <= finalEnd);
  }, [slots, lessons]);

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали ҳафтавӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {format(weekStart, "d MMM")} – {format(addDays(weekStart, 5), "d MMM yyyy")} · {(student as any)?.group?.name ? `Гурӯҳи ${(student as any).group.name}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as any)}>
            <TabsList className="h-9 rounded-xl">
              <TabsTrigger value="day" className="text-xs rounded-lg">Рӯз</TabsTrigger>
              <TabsTrigger value="week" className="text-xs rounded-lg">Ҳафта</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center rounded-xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" onClick={() => setAnchor(view === "day" ? addDays(anchor, -1) : subWeeks(anchor, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-9 px-3 text-xs font-semibold rounded-xl" onClick={() => setAnchor(new Date())}>
              Имрӯз
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" onClick={() => setAnchor(view === "day" ? addDays(anchor, 1) : addWeeks(anchor, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="overflow-x-auto rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="min-w-max lg:min-w-0">
          {/* Day header */}
          <div className={cn(
            "grid",
            view === "day" ? "grid-cols-[80px_1fr]" : "grid-cols-[80px_repeat(6,minmax(160px,1fr))]"
          )} style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
          <div className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wider sticky left-0 z-20 backdrop-blur-md" style={{ color: "hsl(var(--muted-foreground))", background: "hsl(var(--muted)/0.9)" }}>Вақт</div>
          {visibleDays.map((d, i) => {
            const date = view === "day" ? anchor : weekDays[i];
            const isCurrent = isSameDay(date, today);
            return (
              <div key={d.key} className="px-3 py-3 text-center"
                style={{ borderLeft: "1px solid hsl(var(--border))", background: isCurrent ? "hsl(var(--primary)/0.05)" : undefined }}>
                <div className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: isCurrent ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }}>
                  {d.label}
                </div>
                <div className="mt-1 inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm font-bold tabular-nums"
                  style={isCurrent
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { color: "hsl(var(--foreground))" }}>
                  {format(date, "d")}
                </div>
              </div>
            );
          })}
        </div>

        {/* Slot rows */}
        {isLoading ? (
          <div className="flex h-[400px] items-center justify-center text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ…</div>
        ) : activeSlots.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Слотҳои вақт сабт нашудаанд</div>
        ) : (
          <div>
            {activeSlots.map((slot: any, i: number) => (
              <div
                key={slot.id}
                className={cn(
                  "grid transition-colors hover:bg-[hsl(var(--muted)/0.2)]",
                  view === "day" ? "grid-cols-[80px_1fr]" : "grid-cols-[80px_repeat(6,minmax(160px,1fr))]"
                )}
                style={{ borderBottom: i === activeSlots.length - 1 ? undefined : "1px solid hsl(var(--border))" }}
              >
                <div className="flex flex-col items-center justify-center px-2 py-3 sticky left-0 z-10" style={{ background: "hsl(var(--card))", borderRight: "1px solid hsl(var(--border))" }}>
                  <span className="text-[10px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>№{slot.slot_number}</span>
                  <span className="mt-0.5 text-xs font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{slot.start_time?.slice(0, 5)}</span>
                  <span className="text-[10px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{slot.end_time?.slice(0, 5)}</span>
                </div>
                {visibleDays.map((d) => {
                  const items = cell(d.key, slot.id);
                  return (
                    <div key={d.key} className="min-h-[80px] p-1.5" style={{ borderLeft: "1px solid hsl(var(--border))" }}>
                      {items.length === 0 ? (
                        <div className="h-full" />
                      ) : (
                        <div className="space-y-1">
                          {items.map((l: any) => <LessonCard key={l.id} lesson={l} />)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {Object.entries(KIND).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: v.color }} /> {v.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function LessonCard({ lesson }: { lesson: any }) {
  const meta = KIND[lesson.lesson_kind] ?? KIND.lecture;
  const Icon = meta.icon;
  return (
    <HoverCard openDelay={150} closeDelay={80}>
      <HoverCardTrigger asChild>
        <div className="group relative h-full cursor-pointer overflow-hidden rounded-xl p-2 transition-all hover:shadow-md hover:-translate-y-0.5"
          style={{ background: meta.bg, border: `1px solid ${meta.color.replace(')', ' / 0.15)')}` }}>
          <span className="absolute left-0 top-0 h-full w-1" style={{ background: meta.color }} />
          <div className="pl-1.5">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: meta.color }}>
              <Icon className="h-3 w-3" /> {meta.label}
            </div>
            <div className="mt-0.5 line-clamp-2 text-xs font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
              {lesson.subject?.name_tg}
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {lesson.teacher && (
                <span className="inline-flex items-center gap-0.5 truncate">
                  <User className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{lesson.teacher.last_name ?? ""} {lesson.teacher.first_name?.[0] ?? ""}.</span>
                </span>
              )}
              {lesson.classroom && (
                <span className="inline-flex items-center gap-0.5 shrink-0">
                  <MapPin className="h-2.5 w-2.5" />{lesson.classroom.building} {lesson.classroom.number}
                </span>
              )}
            </div>
          </div>
        </div>
      </HoverCardTrigger>
      <HoverCardContent side="right" sideOffset={10} className="hidden lg:block w-72 p-0 overflow-hidden rounded-2xl z-50">
        <div className="h-1 w-full" style={{ background: meta.color }} />
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between">
            <div>
              <Badge className="mb-1 border-0" style={{ background: meta.bg, color: meta.color }}>
                <Icon className="mr-1 h-3 w-3" /> {meta.label}
              </Badge>
              <h4 className="text-sm font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{lesson.subject?.name_tg}</h4>
              {lesson.subject?.code && <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{lesson.subject.code}</p>}
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <Row icon={Clock} label="Вақт" value={`${lesson.slot?.start_time?.slice(0,5)} – ${lesson.slot?.end_time?.slice(0,5)}`} />
            <Row icon={User} label="Устод" value={lesson.teacher ? `${lesson.teacher.last_name ?? ""} ${lesson.teacher.first_name ?? ""}` : "—"} />
            <Row icon={MapPin} label="Аудитория" value={lesson.classroom ? `${lesson.classroom.building} · ${lesson.classroom.number}` : "—"} />
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
      <div className="grid gap-0.5">
        <span className="font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
        <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{value}</span>
      </div>
    </div>
  );
}
