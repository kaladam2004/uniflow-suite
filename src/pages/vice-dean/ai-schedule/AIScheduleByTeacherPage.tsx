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
        return { teacherId: tid, name: data?.teacherById.get(tid) ?? tid, lessons: tLessons, limit, freeSlots };
      })
      .sort((a, b) => b.lessons.length - a.lessons.length);
  }, [data?.lessons, data?.teacherById, teacherIds, limitByTeacher, totalSlotsPerWeek]);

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
          {rows.map(({ teacherId, name, lessons, limit, freeSlots }) => {
            const over = limit != null && lessons.length > limit;
            return (
              <div key={teacherId} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setExpanded(expanded === teacherId ? null : teacherId)}>
                  {expanded === teacherId ? <ChevronDown className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} /> : <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
                  <div className="min-w-[180px]">
                    <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                  </div>
                  <div className="flex-1 flex items-center gap-3 flex-wrap">
                    <span className="text-[12px] font-bold tabular-nums" style={{ color: over ? "hsl(0 84% 45%)" : "hsl(var(--foreground))" }}>
                      {lessons.length}{limit != null ? ` / ${limit}` : ""} {isRu ? "ч/нед" : "соат/ҳафта"}
                    </span>
                    {over && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 42%)" }}>
                        {isRu ? "Перегрузка" : "Аз ҳад зиёд"}
                      </span>
                    )}
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{freeSlots} {isRu ? "свободных окон" : "вақти холӣ"}</span>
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
