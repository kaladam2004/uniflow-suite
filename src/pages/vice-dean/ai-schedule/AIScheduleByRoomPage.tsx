import { useMemo, useState } from "react";
import { Loader2, ChevronDown, ChevronRight } from "lucide-react";
import i18n from "@/i18n";
import { useAIScheduleData, WEEKDAYS } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

const TYPE_LABEL: Record<string, { tg: string; ru: string }> = {
  lecture: { tg: "Толори лексия", ru: "Лекционная" },
  seminar: { tg: "Семинар", ru: "Семинарская" },
  laboratory: { tg: "Лаборатория", ru: "Лаборатория" },
  computer: { tg: "Компютерӣ", ru: "Компьютерный класс" },
  sport: { tg: "Варзишӣ", ru: "Спортзал" },
  other: { tg: "Дигар", ru: "Другое" },
};

export default function AIScheduleByRoomPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId } = useAIScheduleData();
  const [expanded, setExpanded] = useState<string | null>(null);

  const totalSlotsPerWeek = (data?.slots.length ?? 0) * WEEKDAYS.length;

  const rows = useMemo(() => {
    const rooms = data?.rooms ?? [];
    const lessons = data?.lessons ?? [];
    const byRoom = new Map<string, typeof lessons>();
    for (const l of lessons) {
      if (!l.classroom_id) continue;
      byRoom.set(l.classroom_id, [...(byRoom.get(l.classroom_id) ?? []), l]);
    }
    return rooms
      .map((r) => {
        const rLessons = byRoom.get(r.id) ?? [];
        const utilization = totalSlotsPerWeek > 0 ? (rLessons.length / totalSlotsPerWeek) * 100 : 0;
        return { room: r, lessons: rLessons, utilization };
      })
      .sort((a, b) => b.utilization - a.utilization);
  }, [data?.rooms, data?.lessons, totalSlotsPerWeek]);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "По аудиториям" : "Намоиши аудиторияҳо"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Загруженность каждой аудитории в течение недели для предотвращения конфликтов." : "Ҳолати банду басти ҳар аудитория дар тӯли ҳафта, барои пешгирии бархӯрд."}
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
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Аудитории не найдены" : "Аудитория ёфт нашуд"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map(({ room, lessons, utilization }) => (
            <div key={room.id} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setExpanded(expanded === room.id ? null : room.id)}>
                {expanded === room.id ? <ChevronDown className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} /> : <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
                <div className="min-w-[140px]">
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{room.building}-{room.number}</p>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? (TYPE_LABEL[room.type]?.ru ?? room.type) : (TYPE_LABEL[room.type]?.tg ?? room.type)} · {room.capacity} {isRu ? "мест" : "ҷой"}</p>
                </div>
                <div className="flex-1 flex items-center gap-3">
                  <div className="h-2 flex-1 max-w-[280px] overflow-hidden rounded-full" style={{ background: "hsl(var(--muted))" }}>
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, utilization)}%`, background: utilization > 80 ? "hsl(0 84% 52%)" : "hsl(160 68% 40%)" }} />
                  </div>
                  <span className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{utilization.toFixed(0)}%</span>
                  <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{lessons.length} {isRu ? "занятий" : "дарс"}</span>
                </div>
              </button>
              {expanded === room.id && (
                <div className="px-4 pb-4">
                  <AIScheduleMiniGrid
                    lessons={lessons}
                    slots={data?.slots ?? []}
                    subjectById={data?.subjectById ?? new Map()}
                    teacherById={data?.teacherById ?? new Map()}
                    roomById={data?.roomById ?? new Map()}
                    groupNameById={groupNameById}
                    axis="room"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
