import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import {
  CalendarDays,
  UserCheck, MapPin, Clock, BookOpen, Users2
} from "lucide-react";
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { ScheduleDraftConflictBanner } from "@/components/schedule/ScheduleDraftConflictBanner";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  lecture:      { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.25)" },
  seminar:      { bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.25)" },
  lab:          { bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.25)" },
  consultation: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", border: "hsl(var(--border))" },
};
const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консультация",
};



export default function DeanSchedulePage() {
  const [groupFilter, setGroupFilter] = useState<string>("");

  const { data: myFacultyId } = useQuery({
    queryKey: ["my-dean-faculty"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u?.user) return null;
      const { data: roles } = await supabase.from("user_roles").select("role, faculty_id").eq("user_id", u.user.id).is("revoked_at", null);
      return (roles ?? []).find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id ?? null;
    },
  });

  const { data: faculty } = useQuery({
    queryKey: ["my-faculty-info", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").eq("id", myFacultyId!).maybeSingle();
      return data;
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });
  const semesterId = semesters[0]?.id;

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-by-faculty", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, code, name, course, faculty_id, configs:group_schedule_configs(shift)")
        .is("deleted_at", null).eq("is_active", true).eq("faculty_id", myFacultyId!).order("name");
      return (data ?? []).map((g: any) => ({ ...g, shift: g.configs?.[0]?.shift ?? "shift1" }));
    },
  });

  const { data: scheduleRules } = useQuery({
    queryKey: ["schedule-rules", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("scheduling_rules").select("shift1_slot_ids, shift2_slot_ids").eq("faculty_id", myFacultyId!).maybeSingle();
      return data;
    },
  });

  const { data: timeSlots = [] } = useQuery({
    queryKey: ["time-slots-all"],
    queryFn: async () => {
      const { data } = await supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number");
      return data ?? [];
    },
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ["sched-lessons-dean", semesterId, groupFilter, myFacultyId, groups.length],
    enabled: !!semesterId && !!myFacultyId,
    queryFn: async () => {
      let q = supabase.from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id, lesson_kind, week_type, notes")
        .eq("semester_id", semesterId!);
      if (groupFilter) {
        q = q.eq("group_id", groupFilter);
      } else {
        const groupIds = groups.map((g) => g.id);
        if (groupIds.length === 0) return [];
        q = q.in("group_id", groupIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonSubjectIds = useMemo(() => [...new Set(lessons.map((l) => l.subject_id))], [lessons]);
  const lessonTeacherIds = useMemo(() => [...new Set(lessons.map((l) => l.teacher_id))], [lessons]);
  const lessonRoomIds = useMemo(() => [...new Set(lessons.map((l) => l.classroom_id).filter(Boolean))], [lessons]);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-by-ids", lessonSubjectIds],
    enabled: lessonSubjectIds.length > 0,
    queryFn: async () => (await supabase.from("subjects").select("id, code, name_tg").in("id", lessonSubjectIds)).data ?? [],
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["teachers-by-ids", lessonTeacherIds],
    enabled: lessonTeacherIds.length > 0,
    queryFn: async () => (await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", lessonTeacherIds)).data ?? [],
  });
  const { data: lessonRooms = [] } = useQuery({
    queryKey: ["rooms-by-ids", lessonRoomIds],
    enabled: lessonRoomIds.length > 0,
    queryFn: async () => (await supabase.from("classrooms").select("id, building, number").in("id", lessonRoomIds)).data ?? [],
  });


  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teacherProfiles.map((t) => [t.user_id, t])), [teacherProfiles]);
  const roomMap = useMemo(() => new Map(lessonRooms.map((r) => [r.id, r])), [lessonRooms]);

  const cellMap = useMemo(() => {
    const m = new Map<string, typeof lessons>();
    for (const l of lessons) {
      const k = `${l.group_id}|${l.weekday}|${l.time_slot_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    return m;
  }, [lessons]);

  const visibleGroups = useMemo(() => (groupFilter ? groups.filter((g) => g.id === groupFilter) : groups), [groups, groupFilter]);

  const { data: draftConflicts } = useScheduleDraftConflicts(useMemo(() => visibleGroups.map((g) => g.id), [visibleGroups]), semesterId);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали дарсҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{faculty?.name_tg ?? "—"} · Ҷараёни таълим ва захираҳои факултет</p>
        </div>
        <Select value={groupFilter || "__all"} onValueChange={(v) => setGroupFilter(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-9 w-[240px] rounded-xl text-[12.5px]"><SelectValue placeholder="Интихоби гурӯҳ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">Ҳама гурӯҳҳо</SelectItem>
            {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {visibleGroups.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <CalendarDays className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ ёфт нашуд</p>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleGroups.map((g) => {
            const shiftSlots = g.shift === "shift2"
              ? (scheduleRules?.shift2_slot_ids ?? [])
              : (scheduleRules?.shift1_slot_ids ?? []);

            const groupLessonSlotIds = new Set(lessons.filter((l) => l.group_id === g.id).map((l) => l.time_slot_id));

            const groupTimeSlots = timeSlots.filter((ts) =>
              shiftSlots.includes(ts.id) || groupLessonSlotIds.has(ts.id)
            );

            const displaySlots = groupTimeSlots.length > 0 ? groupTimeSlots : timeSlots;

            return (
            <div key={g.id}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl text-[15px] font-bold flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>{g.course}</div>
                  <div>
                    <h3 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{g.name}</h3>
                    <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{g.code} · {g.course}-курс</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Дарсҳои ҳафта</p>
                  <p className="text-[13px] font-bold" style={{ color: "hsl(258 76% 50%)" }}>{lessons.filter((l) => l.group_id === g.id).length} соат</p>
                </div>
              </div>

              {draftConflicts?.get(g.id) && (
                <div className="mb-3">
                  <ScheduleDraftConflictBanner conflict={draftConflicts.get(g.id)!} />
                </div>
              )}

              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                        <th className="sticky left-0 z-20 w-28 px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>Вақт</th>
                        {WEEKDAYS.map((d) => (
                          <th key={d} className="px-4 py-3 text-center text-[10px] font-semibold uppercase tracking-widest" style={{ borderLeft: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>{DAY_NAMES[d]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {displaySlots.map((ts) => (
                        <tr key={ts.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                          <td className="sticky left-0 z-20 px-4 py-3" style={{ background: "hsl(var(--card))", borderRight: "1px solid hsl(var(--border))" }}>
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3 w-3" style={{ color: "hsl(258 76% 50%)" }} />
                              <span className="text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{String(ts.start_time).slice(0, 5)}</span>
                            </div>
                            <span className="text-[10px] tabular-nums ml-[18px]" style={{ color: "hsl(var(--muted-foreground))" }}>{String(ts.end_time).slice(0, 5)}</span>
                          </td>
                          {WEEKDAYS.map((d) => {
                            const cell = cellMap.get(`${g.id}|${d}|${ts.id}`) ?? [];
                            const lesson = cell[0];
                            const ks = lesson ? (KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture) : null;
                            return (
                              <td key={d} className="p-1.5 align-top min-w-[170px]" style={{ borderLeft: "1px solid hsl(var(--border))" }}>
                                {lesson && ks ? (
                                  <HoverCard openDelay={200} closeDelay={100}>
                                    <HoverCardTrigger asChild>
                                      <div className="group relative z-10 p-3 rounded-xl transition-all duration-300 hover:scale-105 hover:shadow-xl hover:z-20 cursor-pointer"
                                        style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
                                        <div className="flex items-center justify-between mb-1.5">
                                          <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{KIND_LABEL[lesson.lesson_kind] ?? lesson.lesson_kind}</span>
                                        </div>
                                        <p className="text-[11px] font-bold leading-tight mb-1.5 line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>{subjectMap.get(lesson.subject_id)?.name_tg ?? "—"}</p>
                                        <div className="space-y-1">
                                          <div className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                            <UserCheck className="h-3 w-3 flex-shrink-0" />
                                            <span className="text-[10px] font-medium truncate">{(() => { const t = teacherMap.get(lesson.teacher_id); return t ? `${t.last_name} ${t.first_name}` : "—"; })()}</span>
                                          </div>
                                          <div className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                            <MapPin className="h-3 w-3 flex-shrink-0" />
                                            <span className="text-[10px] font-medium">{(() => { const r = roomMap.get(lesson.classroom_id); return r ? `${r.building}-${r.number}` : "—"; })()}</span>
                                          </div>
                                        </div>
                                        {lesson.week_type !== "weekly" && (
                                          <div className="mt-1.5 pt-1.5" style={{ borderTop: `1px solid ${ks.border}` }}>
                                            <span className="text-[8px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{lesson.week_type === "odd" ? "Ҳафтаи тоқ" : "Ҳафтаи ҷуфт"}</span>
                                          </div>
                                        )}
                                      </div>
                                    </HoverCardTrigger>
                                    <HoverCardContent side="top" className="w-[320px] p-5 rounded-3xl border shadow-xl" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
                                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl mb-4" style={{ background: ks.bg, color: ks.color }}>
                                        <BookOpen className="h-4 w-4" />
                                        <span className="text-[13px] font-bold">{KIND_LABEL[lesson.lesson_kind] ?? lesson.lesson_kind}</span>
                                      </div>
                                      
                                      <div className="mb-6">
                                        <h3 className="text-[17px] font-extrabold leading-tight tracking-tight mb-1.5" style={{ color: "hsl(var(--foreground))" }}>
                                          {subjectMap.get(lesson.subject_id)?.name_tg ?? "—"}
                                        </h3>
                                        <p className="text-[13px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                                          {subjectMap.get(lesson.subject_id)?.code ?? "—"}
                                        </p>
                                      </div>

                                      <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                            <Clock className="h-4 w-4" />
                                            <span className="text-[14px]">Вақт:</span>
                                          </div>
                                          <span className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                                            {String(ts.start_time).slice(0, 5)} – {String(ts.end_time).slice(0, 5)}
                                          </span>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                            <Users2 className="h-4 w-4" />
                                            <span className="text-[14px]">Гурӯҳ:</span>
                                          </div>
                                          <span className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                                            {g.name}
                                          </span>
                                        </div>

                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                            <MapPin className="h-4 w-4" />
                                            <span className="text-[14px]">Аудитория:</span>
                                          </div>
                                          <span className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                                            {(() => { const r = roomMap.get(lesson.classroom_id); return r ? `Бинои ${r.building} · ${r.number}` : "—"; })()}
                                          </span>
                                        </div>
                                      </div>
                                    </HoverCardContent>
                                  </HoverCard>
                                ) : (
                                  <div className="w-full h-full min-h-[86px] rounded-xl" style={{ border: "1px dashed hsl(var(--border)/0.4)" }} />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
