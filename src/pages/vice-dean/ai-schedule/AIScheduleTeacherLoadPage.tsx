import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, BriefcaseBusiness } from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAIScheduleData } from "./useAIScheduleData";

/**
 * Real workload dashboard: teacher_loads (assigned hours/week per
 * teacher+subject+group, entered by Head of Department) summed per teacher,
 * checked against teacher_profiles.weekly_hours_limit, and cross-checked
 * against how many lessons are actually placed in schedule_lessons for that
 * teacher this semester — a genuine "assigned vs scheduled" gap indicator,
 * not a single derived number.
 */
export default function AIScheduleTeacherLoadPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading: scheduleLoading, error: scheduleError, facultyId, semester } = useAIScheduleData();
  const groupIds = useMemo(() => (data?.groups ?? []).map((g) => g.id), [data?.groups]);

  const { data: loadRows, isLoading: loadsLoading, error: loadsError } = useQuery({
    queryKey: ["ai-schedule-teacher-loads", groupIds, semester?.id],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("teacher_loads")
        .select("teacher_id, hours_per_week, subject_id")
        .in("group_id", groupIds)
        .eq("semester_id", semester!.id)
        .is("deleted_at", null);
      if (error) throw error;
      return rows ?? [];
    },
    enabled: groupIds.length > 0 && !!semester,
  });

  const teacherIds = useMemo(() => [...new Set((loadRows ?? []).map((r) => r.teacher_id))], [loadRows]);

  const { data: teacherInfo } = useQuery({
    queryKey: ["ai-schedule-teacher-load-info", teacherIds],
    queryFn: async () => {
      const [{ data: profiles }, { data: limits }] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds),
        supabase.from("teacher_profiles").select("user_id, weekly_hours_limit").in("user_id", teacherIds),
      ]);
      return {
        nameById: new Map((profiles ?? []).map((p) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")])),
        limitById: new Map((limits ?? []).map((l) => [l.user_id, l.weekly_hours_limit])),
      };
    },
    enabled: teacherIds.length > 0,
  });

  const rows = useMemo(() => {
    const assignedByTeacher = new Map<string, number>();
    for (const r of loadRows ?? []) assignedByTeacher.set(r.teacher_id, (assignedByTeacher.get(r.teacher_id) ?? 0) + (r.hours_per_week ?? 0));

    const scheduledByTeacher = new Map<string, number>();
    for (const l of data?.lessons ?? []) scheduledByTeacher.set(l.teacher_id, (scheduledByTeacher.get(l.teacher_id) ?? 0) + 1);

    return teacherIds
      .map((tid) => {
        const assigned = assignedByTeacher.get(tid) ?? 0;
        const scheduled = scheduledByTeacher.get(tid) ?? 0;
        const limit = teacherInfo?.limitById.get(tid) ?? null;
        return {
          teacherId: tid,
          name: teacherInfo?.nameById.get(tid) ?? tid,
          assigned, scheduled, limit,
          overLimit: limit != null && assigned > limit,
          gap: assigned - scheduled,
        };
      })
      .sort((a, b) => b.assigned - a.assigned);
  }, [loadRows, teacherIds, teacherInfo, data?.lessons]);

  const isLoading = scheduleLoading || loadsLoading;
  const error = scheduleError ?? loadsError;

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Нагрузка преподавателей" : "Сарбории омӯзгорон"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Часовая нагрузка каждого преподавателя в сравнении с нормой кафедры — для баланса расписания." : "Сарбории соатии ҳар омӯзгор дар муқоиса бо меъёри кафедра — барои тавозуни ҷадвал."}
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <BriefcaseBusiness className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нагрузка преподавателей не назначена (teacher_loads пуст для этого семестра)" : "Сарбории омӯзгорон таъин нашудааст (teacher_loads барои ин семестр холист)"}</p>
        </div>
      ) : (
        <div className="table-wrap overflow-x-auto rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr>
                <th className="px-4 py-3 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{isRu ? "Преподаватель" : "Омӯзгор"}</th>
                <th className="px-4 py-3 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{isRu ? "Назначено (teacher_loads)" : "Таъиншуда (teacher_loads)"}</th>
                <th className="px-4 py-3 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{isRu ? "Норма" : "Меъёр"}</th>
                <th className="px-4 py-3 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{isRu ? "В расписании" : "Дар ҷадвал"}</th>
                <th className="px-4 py-3 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{isRu ? "Разрыв" : "Фарқият"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.teacherId}>
                  <td className="px-4 py-2.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{r.name}</td>
                  <td className="px-4 py-2.5 text-[12.5px] tabular-nums" style={{ color: r.overLimit ? "hsl(0 84% 45%)" : "hsl(var(--foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
                    {r.assigned} {isRu ? "ч" : "соат"}{r.overLimit && <span className="ml-2 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase" style={{ background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 42%)" }}>{isRu ? "перегрузка" : "аз ҳад зиёд"}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-[12.5px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{r.limit ?? "—"}</td>
                  <td className="px-4 py-2.5 text-[12.5px] tabular-nums" style={{ color: "hsl(var(--foreground))", borderBottom: "1px solid hsl(var(--border))" }}>{r.scheduled} {isRu ? "занятий" : "дарс"}</td>
                  <td className="px-4 py-2.5 text-[12.5px] tabular-nums" style={{ color: r.gap !== 0 ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
                    {r.gap > 0 ? `−${r.gap}` : r.gap < 0 ? `+${-r.gap}` : "0"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
