import { History, Loader2 } from "lucide-react";
import i18n from "@/i18n";
import { useOwnFacultyId, useScheduleVersions, useScheduleVersionActors, type ScheduleVersionStatus } from "./useScheduleVersions";

const STATUS_LABEL: Record<ScheduleVersionStatus, { tg: string; ru: string; bg: string; color: string }> = {
  draft:            { tg: "Лоиҳа",           ru: "Черновик",     bg: "hsl(var(--muted))",           color: "hsl(var(--muted-foreground))" },
  pending_approval: { tg: "Интизори тасдиқ", ru: "На согласовании", bg: "hsl(38 92% 50% / 0.12)",   color: "hsl(38 84% 36%)" },
  approved:         { tg: "Тасдиқшуда",      ru: "Согласовано",  bg: "hsl(217 91% 60% / 0.12)",     color: "hsl(217 80% 48%)" },
  published:        { tg: "Нашршуда",        ru: "Опубликовано", bg: "hsl(160 70% 36% / 0.12)",     color: "hsl(160 68% 28%)" },
  rejected:         { tg: "Радшуда",         ru: "Отклонено",    bg: "hsl(346 78% 52% / 0.12)",     color: "hsl(346 76% 42%)" },
};

export default function AIScheduleHistoryPage() {
  const isRu = i18n.language === "ru";
  const facultyId = useOwnFacultyId();
  const { data: versions = [], isLoading, error } = useScheduleVersions(facultyId);
  const { data: actorNames } = useScheduleVersionActors(versions);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? "История изменений" : "Таърихи тағйирот"}
        </h1>
        <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Полная история всех версий расписания факультета." : "Таърихи пурраи ҳамаи версияҳои ҷадвали факултет."}
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : versions.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <History className="mb-3 h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "История пуста" : "Таърих холист"}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          {versions.map((v) => {
            const st = STATUS_LABEL[v.status];
            return (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{v.group_name}</span>
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>v{v.version_no}</span>
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: st.bg, color: st.color }}>{isRu ? st.ru : st.tg}</span>
                    {v.is_active && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "hsl(160 70% 36% / 0.15)", color: "hsl(160 68% 28%)" }}>{isRu ? "живая" : "фаъол"}</span>
                    )}
                  </div>
                  <p className="mt-1 space-x-3 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span>{isRu ? "Создано" : "Сохта шуд"}: {new Date(v.created_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}{v.generated_by && actorNames?.get(v.generated_by) ? ` (${actorNames.get(v.generated_by)})` : ""}</span>
                    {v.submitted_at && <span>· {isRu ? "Отправлено" : "Пешниҳод"}: {new Date(v.submitted_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}</span>}
                    {v.approved_at && <span>· {isRu ? "Согласовано" : "Тасдиқ"}: {new Date(v.approved_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}{v.approved_by && actorNames?.get(v.approved_by) ? ` (${actorNames.get(v.approved_by)})` : ""}</span>}
                    {v.rejected_at && <span>· {isRu ? "Отклонено" : "Рад шуд"}: {new Date(v.rejected_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}{v.rejection_reason ? ` — ${v.rejection_reason}` : ""}</span>}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
