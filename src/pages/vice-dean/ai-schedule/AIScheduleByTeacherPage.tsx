import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ChevronDown, ChevronRight } from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAIScheduleData, WEEKDAYS } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

export default function AIScheduleByTeacherPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId } = useAIScheduleData();
  const [expanded, setExpanded] = useState<string | null>(null);
  const teacherIds = data?.teacherIds ?? [];

  const { data: limitByTeacher } = useQuery({
    queryKey: ["ai-schedule-teacher-limits", teacherIds],
    queryFn: async () => {
      const { data: rows, error: e } = await supabase.from("teacher_profiles").select("user_id, weekly_hours_limit").in("user_id", teacherIds);
      if (e) throw e;
      return new Map((rows ?? []).map((r) => [r.user_id, r.weekly_hours_limit]));
    },
    enabled: teacherIds.length > 0,
  });

  const totalSlotsPerWeek = (data?.slots.length ?? 0) * WEEKDAYS.length;

  const rows = useMemo(() => {
    const lessons = data?.lessons ?? [];
    const byTeacher = new Map<string, typeof lessons>();
    for (const l of lessons) byTeacher.set(l.teacher_id, [...(byTeacher.get(l.teacher_id) ?? []), l]);
    return teacherIds
      .map((tid) => {
        const tLessons = byTeacher.get(tid) ?? [];
        const limit = limitByTeacher?.get(tid) ?? null;
        const freeSlots = Math.max(0, totalSlotsPerWeek - tLessons.length);
        const subjectCount = new Set(tLessons.map((l) => l.subject_id)).size;
        const groupCount = new Set(tLessons.map((l) => l.group_id)).size;
        return { teacherId: tid, name: data?.teacherById.get(tid) ?? tid, lessons: tLessons, limit, freeSlots, subjectCount, groupCount };
      })
      .sort((a, b) => b.lessons.length - a.lessons.length);
  }, [data?.lessons, data?.teacherById, teacherIds, limitByTeacher, totalSlotsPerWeek]);

  const maxCount = Math.max(1, ...rows.map((r) => r.limit ?? r.lessons.length));

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "По преподавателям" : "Намоиши омӯзгорон"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Личное расписание каждого преподавателя с общей нагрузкой и свободными окнами." : "Ҷадвали шахсии ҳар омӯзгор бо сарбории умумӣ ва вақтҳои озод."}
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Занятий не найдено" : "Дарс ёфт нашуд"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map(({ teacherId, name, lessons, limit, freeSlots, subjectCount, groupCount }) => {
            const over = limit != null && lessons.length > limit;
            const progress = Math.min(100, (lessons.length / (limit || maxCount)) * 100);
            const initials = name.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase().slice(0, 2);

            return (
              <div key={teacherId} className="rounded-2xl overflow-hidden print:border-none print:shadow-none print:bg-transparent" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left print:hidden" onClick={() => setExpanded(expanded === teacherId ? null : teacherId)}>
                  {expanded === teacherId ? <ChevronDown className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} /> : <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-bold" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                    {initials || "T"}
                  </div>
                  <div className="min-w-[180px]">
                    <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                    <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {subjectCount} {isRu ? "предметов" : "фан"} · {groupCount} {isRu ? "групп" : "гурӯҳ"}
                    </p>
                  </div>
                  <div className="flex-1 flex items-center gap-3 flex-wrap">
                    <div className="h-2 flex-1 max-w-[200px] overflow-hidden rounded-full hidden sm:block" style={{ background: "hsl(var(--muted))" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: over ? "hsl(0 84% 45%)" : "hsl(38 84% 48%)" }} />
                    </div>
                    <span className="text-[12px] font-bold tabular-nums" style={{ color: over ? "hsl(0 84% 45%)" : "hsl(var(--foreground))" }}>
                      {lessons.length}{limit != null ? <span className="text-[10px] font-normal" style={{ color: "hsl(var(--muted-foreground))" }}> / {limit}</span> : ""} <span className="text-[10px] font-normal ml-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "ч/нед" : "соат"}</span>
                    </span>
                    {over && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 42%)" }}>
                        {isRu ? "Перегрузка" : "Аз ҳад зиёд"}
                      </span>
                    )}
                    <span className="text-[11px] hidden md:inline" style={{ color: "hsl(var(--muted-foreground))" }}>{freeSlots} {isRu ? "свободных окон" : "вақти холӣ"}</span>
                  </div>
                </button>
                {expanded === teacherId && (
                  <div className="px-4 pb-4">
                    <AIScheduleMiniGrid
                      lessons={lessons}
                      slots={data?.slots ?? []}
                      subjectById={data?.subjectById ?? new Map()}
                      teacherById={data?.teacherById ?? new Map()}
                      roomById={data?.roomById ?? new Map()}
                      groupNameById={groupNameById}
                      axis="teacher"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
