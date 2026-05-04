import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowUpRight, BookOpen, CalendarDays, Clock, ClipboardList,
  FileText, GraduationCap, Sparkles, Users, ChevronRight, MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard } from "@/components/smart/SmartCard";
import { SmartHero } from "@/components/smart/SmartHero";
import { SmartStatCard } from "@/components/smart";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const WEEKDAY_LABELS: Record<string, string> = {
  sun: "Якшанбе", mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

export default function TeacherDashboard() {
  const { user, profile } = useAuth();
  const teacherId = user?.id;

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () =>
      (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });

  const { data: loads = [], isLoading: loadsL } = useQuery({
    queryKey: ["td-loads", teacherId, semester?.id],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, subject:subjects(id,name_tg,code), group:groups(id,name)")
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).is("deleted_at", null);
      return data ?? [];
    },
  });

  const todayKey = WEEKDAY_KEYS[new Date().getDay()];
  const { data: today = [], isLoading: todayL } = useQuery({
    queryKey: ["td-today", teacherId, semester?.id, todayKey],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`id, lesson_kind,
          subject:subjects(name_tg,code),
          group:groups(name),
          classroom:classrooms(building,number),
          time_slot:time_slots(start_time,end_time,slot_number)`)
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).eq("weekday", todayKey as never);
      return (data ?? []).sort((a: never, b: never) =>
        ((a as never as { time_slot?: { start_time?: string } }).time_slot?.start_time ?? "")
          .localeCompare(((b as never as { time_slot?: { start_time?: string } }).time_slot?.start_time ?? "")));
    },
  });

  const stats = useMemo(() => {
    const subjects = new Set(loads.map((l: never) => (l as never as { subject?: { id?: string } }).subject?.id));
    const groups = new Set(loads.map((l: never) => (l as never as { group?: { id?: string } }).group?.id));
    const hours = loads.reduce((s: number, l: never) => s + ((l as never as { hours_per_week?: number }).hours_per_week ?? 0), 0);
    return { subjects: subjects.size, groups: groups.size, hours, today: today.length };
  }, [loads, today]);

  const groupRows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; subjects: Set<string> }>();
    (loads as never[]).forEach((l) => {
      const load = l as { group?: { id?: string; name?: string }; subject?: { name_tg?: string } };
      if (!load.group?.id) return;
      const r = map.get(load.group.id) ?? { id: load.group.id, name: load.group.name ?? "", subjects: new Set<string>() };
      if (load.subject?.name_tg) r.subjects.add(load.subject.name_tg);
      map.set(load.group.id, r);
    });
    return Array.from(map.values());
  }, [loads]);

  return (
    <div className="space-y-6">

      {/* Hero */}
      <SmartHero
        eyebrow={format(new Date(), "EEEE, d MMMM yyyy")}
        title={`Салом, ${profile?.first_name || "Устод"}.`}
        subtitle={
          stats.today > 0
            ? `Имрӯз ${stats.today} дарс доред. Журналро тайёр кунед.`
            : "Имрӯз дарс надоред. Рӯзи бобарор!"
        }
      />

      {/* Quick stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Дарсҳои имрӯз" value={stats.today}    loading={todayL} icon={CalendarDays} tone="blue"   />
        <SmartStatCard label="Гурӯҳҳо"        value={stats.groups}   loading={loadsL} icon={Users}        tone="violet" />
        <SmartStatCard label="Фанҳо"           value={stats.subjects} loading={loadsL} icon={BookOpen}     tone="green"  />
        <SmartStatCard label="Соат / ҳафта"   value={stats.hours}    loading={loadsL} icon={Clock}        tone="amber"  />
      </section>

      {/* Two-column body */}
      <section className="grid gap-6 lg:grid-cols-3">

        {/* Today's schedule (2 cols) */}
        <SmartCard
          title="Ҷадвали имрӯз"
          description={WEEKDAY_LABELS[todayKey]}
          className="lg:col-span-2"
          actions={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/teacher/schedule">
                Ҳамаи ҳафта <ArrowUpRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          }
        >
          {todayL ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-md" />)}
            </div>
          ) : today.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1 py-10 text-center">
              <CalendarDays className="h-8 w-8 text-[hsl(var(--sm-text-subtle))]" />
              <p className="text-sm text-[hsl(var(--sm-text-muted))]">Имрӯз дарс нест</p>
            </div>
          ) : (
            <ul className="divide-y divide-[hsl(var(--sm-divider))]">
              {(today as never[]).map((l) => {
                const lesson = l as {
                  id: string; lesson_kind?: string;
                  subject?: { name_tg?: string };
                  group?: { name?: string };
                  classroom?: { building?: string; number?: string };
                  time_slot?: { start_time?: string; end_time?: string };
                };
                return (
                  <li key={lesson.id}>
                    <Link
                      to="/teacher/journal"
                      className="flex items-center gap-3 rounded-md px-3 py-3 hover:bg-[hsl(var(--sm-surface-2))]"
                    >
                      <div className="flex w-14 shrink-0 flex-col items-center">
                        <span className="text-sm font-bold tabular-nums text-[hsl(var(--sm-text))]">
                          {lesson.time_slot?.start_time?.slice(0, 5)}
                        </span>
                        <span className="text-[10px] tabular-nums text-[hsl(var(--sm-text-muted))]">
                          {lesson.time_slot?.end_time?.slice(0, 5)}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "h-10 w-1 rounded-full shrink-0",
                          lesson.lesson_kind === "lab"      ? "bg-rose-500" :
                          lesson.lesson_kind === "seminar"  ? "bg-emerald-500" :
                          lesson.lesson_kind === "practice" ? "bg-violet-500" : "bg-blue-500",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-[hsl(var(--sm-text))]">
                          {lesson.subject?.name_tg}
                        </div>
                        <div className="mt-0.5 flex items-center gap-3 text-[11px] text-[hsl(var(--sm-text-muted))]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />{lesson.group?.name}
                          </span>
                          {lesson.classroom && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />{lesson.classroom.building} {lesson.classroom.number}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[hsl(var(--sm-text-subtle))]" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SmartCard>

        {/* Right column */}
        <div className="space-y-6">

          {/* Quick actions */}
          <SmartCard title="Амалҳои зуд">
            <div className="grid grid-cols-2 gap-2">
              {[
                { to: "/teacher/journal",  label: "Журнал",  icon: BookOpen },
                { to: "/teacher/schedule", label: "Ҷадвал",  icon: CalendarDays },
                { to: "/teacher/exams",    label: "Имтиҳон", icon: GraduationCap },
                { to: "/teacher/homework", label: "Вазифа",  icon: ClipboardList },
                { to: "/teacher/quizzes",  label: "AI Quiz", icon: Sparkles },
                { to: "/teacher/reports",  label: "Гузориш", icon: FileText },
              ].map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  className="flex items-center gap-2 rounded-md border border-transparent px-3 py-2 text-xs font-medium text-[hsl(var(--sm-text))] hover:border-[hsl(var(--sm-border))] hover:bg-[hsl(var(--sm-surface-2))]"
                >
                  <a.icon className="h-4 w-4 text-[hsl(var(--sm-text-muted))]" />
                  {a.label}
                </Link>
              ))}
            </div>
          </SmartCard>

          {/* My groups */}
          <SmartCard
            title="Гурӯҳҳои ман"
            flush
            actions={
              <Badge variant="outline" className="text-[10px]">{groupRows.length}</Badge>
            }
          >
            <ul className="divide-y divide-[hsl(var(--sm-divider))]">
              {loadsL ? (
                <li className="p-4"><Skeleton className="h-6 w-full" /></li>
              ) : groupRows.length === 0 ? (
                <li className="px-4 py-6 text-center text-xs text-[hsl(var(--sm-text-muted))]">Гурӯҳ нест</li>
              ) : (
                <>
                  {groupRows.slice(0, 6).map((g) => (
                    <li key={g.id}>
                      <Link
                        to="/teacher/groups"
                        className="flex items-center justify-between px-4 py-2.5 hover:bg-[hsl(var(--sm-surface-2))]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[hsl(var(--sm-text))]">{g.name}</div>
                          <div className="truncate text-[11px] text-[hsl(var(--sm-text-muted))]">
                            {Array.from(g.subjects).join(" · ")}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[hsl(var(--sm-text-subtle))]" />
                      </Link>
                    </li>
                  ))}
                  {groupRows.length > 6 && (
                    <li>
                      <Link
                        to="/teacher/groups"
                        className="flex items-center justify-center gap-1 px-4 py-2.5 text-xs font-medium text-primary hover:bg-[hsl(var(--sm-surface-2))]"
                      >
                        Яна {groupRows.length - 6} та кӯриш <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </li>
                  )}
                </>
              )}
            </ul>
          </SmartCard>

        </div>
      </section>
    </div>
  );
}
