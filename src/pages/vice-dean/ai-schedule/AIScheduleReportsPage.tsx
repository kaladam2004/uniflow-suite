import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useOwnFacultyId, useScheduleVersions, type ScheduleVersionStatus } from "./useScheduleVersions";

const STATUS_ORDER: ScheduleVersionStatus[] = ["draft", "pending_approval", "approved", "published", "rejected"];
const STATUS_LABEL: Record<ScheduleVersionStatus, { tg: string; ru: string; color: string }> = {
  draft:            { tg: "Лоиҳа",           ru: "Черновик",       color: "hsl(var(--muted-foreground))" },
  pending_approval: { tg: "Интизори тасдиқ", ru: "На согласовании", color: "hsl(38 84% 36%)" },
  approved:         { tg: "Тасдиқшуда",      ru: "Согласовано",   color: "hsl(217 80% 48%)" },
  published:        { tg: "Нашршуда",        ru: "Опубликовано",  color: "hsl(160 68% 28%)" },
  rejected:         { tg: "Радшуда",         ru: "Отклонено",     color: "hsl(346 76% 42%)" },
};

interface TeacherWorkloadRow { teacher_id: string; teacher_name: string | null; assigned_hours_per_week: number; weekly_hours_limit: number | null; status: string }

export default function AIScheduleReportsPage() {
  const isRu = i18n.language === "ru";
  const facultyId = useOwnFacultyId();
  const { data: versions = [] } = useScheduleVersions(facultyId);
  const [loadingWorkload, setLoadingWorkload] = useState(false);
  const [workload, setWorkload] = useState<TeacherWorkloadRow[] | null>(null);

  const { data: semesters = [] } = useQuery({
    queryKey: ["ai-schedule-reports-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true);
      return data ?? [];
    },
  });
  const semester = semesters[0] ?? null;

  const { data: roomUtilization = [] } = useQuery({
    queryKey: ["ai-schedule-room-utilization", facultyId, semester?.id],
    queryFn: async () => {
      const { data: groupsRaw } = await supabase.from("groups").select("id").eq("faculty_id", facultyId!).eq("is_active", true).is("deleted_at", null);
      const groupIds = (groupsRaw ?? []).map((g) => g.id);
      if (groupIds.length === 0) return [];
      const { data: lessons } = await supabase.from("schedule_lessons").select("classroom_id").in("group_id", groupIds).eq("semester_id", semester!.id).not("classroom_id", "is", null);
      const counts = new Map<string, number>();
      for (const l of lessons ?? []) counts.set(l.classroom_id as string, (counts.get(l.classroom_id as string) ?? 0) + 1);
      const roomIds = [...counts.keys()];
      if (roomIds.length === 0) return [];
      const { data: rooms } = await supabase.from("classrooms").select("id, building, number, capacity").in("id", roomIds);
      return (rooms ?? []).map((r) => ({ label: `${r.building}-${r.number}`, capacity: r.capacity, bookings: counts.get(r.id) ?? 0 })).sort((a, b) => b.bookings - a.bookings);
    },
    enabled: !!facultyId && !!semester,
  });

  const loadWorkload = async () => {
    if (!facultyId || !semester) return;
    setLoadingWorkload(true);
    try {
      const { data, error } = await supabase.functions.invoke("schedule-readiness", { body: { faculty_id: facultyId, semester_id: semester.id } });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setWorkload(data.teacher_workload as TeacherWorkloadRow[]);
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setLoadingWorkload(false);
    }
  };

  const statusCounts = STATUS_ORDER.map((s) => ({ status: s, count: versions.filter((v) => v.status === s).length }));

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Отчёты" : "Ҳисоботҳо"}</h1>
        <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Реальная аналитика по версиям, аудиториям и нагрузке." : "Таҳлили воқеӣ рӯи версияҳо, аудиторияҳо ва сарборӣ."}</p>
      </div>

      {/* Version funnel */}
      <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="mb-3 text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Версии расписания" : "Версияҳои ҷадвал"}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {statusCounts.map((s) => (
            <div key={s.status} className="rounded-xl p-3 text-center" style={{ background: "hsl(var(--muted)/0.4)" }}>
              <p className="text-[18px] font-bold tabular-nums" style={{ color: STATUS_LABEL[s.status].color }}>{s.count}</p>
              <p className="mt-0.5 text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? STATUS_LABEL[s.status].ru : STATUS_LABEL[s.status].tg}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Room utilization */}
      <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="mb-3 text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Загрузка аудиторий" : "Сарбории аудиторияҳо"}</p>
        {roomUtilization.length === 0 ? (
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нет данных" : "Маълумот нест"}</p>
        ) : (
          <div className="space-y-1.5">
            {roomUtilization.map((r) => (
              <div key={r.label} className="flex items-center justify-between rounded-lg px-3 py-1.5" style={{ background: "hsl(var(--muted)/0.3)" }}>
                <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.label}</span>
                <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.bookings} {isRu ? "занятий/нед" : "дарс/ҳафта"} · {isRu ? "вместимость" : "гунҷоиш"} {r.capacity}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Teacher workload */}
      <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Нагрузка преподавателей" : "Сарбории омӯзгорон"}</p>
          <Button size="sm" variant="outline" onClick={loadWorkload} disabled={loadingWorkload} className="h-8 gap-1.5 rounded-lg text-[11.5px]">
            {loadingWorkload ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} {isRu ? "Загрузить" : "Ҳисоб кардан"}
          </Button>
        </div>
        {!workload ? (
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нажмите «Загрузить»" : "Тугмаро пахш кунед"}</p>
        ) : workload.length === 0 ? (
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нет данных" : "Маълумот нест"}</p>
        ) : (
          <div className="space-y-1.5">
            {workload.map((t) => (
              <div key={t.teacher_id} className="flex items-center justify-between rounded-lg px-3 py-1.5" style={{ background: t.status === "over" ? "hsl(346 78% 52% / 0.08)" : "hsl(var(--muted)/0.3)" }}>
                <span className="text-[12px] font-semibold" style={{ color: t.status === "over" ? "hsl(346 76% 42%)" : "hsl(var(--foreground))" }}>{t.teacher_name ?? t.teacher_id}</span>
                <span className="text-[11px]" style={{ color: t.status === "over" ? "hsl(346 76% 42%)" : "hsl(var(--muted-foreground))" }}>{t.assigned_hours_per_week} / {t.weekly_hours_limit ?? "—"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
