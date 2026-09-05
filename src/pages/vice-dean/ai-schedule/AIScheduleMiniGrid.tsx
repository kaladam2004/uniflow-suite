import { useMemo } from "react";
import i18n from "@/i18n";
import { WEEKDAYS, type AIScheduleLesson, type TimeSlot } from "./useAIScheduleData";

interface Props {
  lessons: AIScheduleLesson[];
  slots: TimeSlot[];
  subjectById: Map<string, string>;
  teacherById: Map<string, string>;
  roomById: Map<string, string>;
  groupNameById: Map<string, string>;
  /** Which label to show as the lesson card's secondary line — omit the axis
   *  the page is already sliced by (e.g. a single-teacher grid doesn't need
   *  to repeat that teacher's name on every card). */
  axis?: "group" | "teacher" | "room";
}

/** Compact read-only weekly grid, shared by Week View and every By-X
 *  drill-down — a single rendering of the same real schedule_lessons rows,
 *  sliced differently per caller instead of duplicated per page. */
export function AIScheduleMiniGrid({ lessons, slots, subjectById, teacherById, roomById, groupNameById, axis }: Props) {
  const isRu = i18n.language === "ru";

  const grid = useMemo(() => {
    const map = new Map<string, AIScheduleLesson[]>();
    for (const l of lessons) {
      const key = `${l.weekday}-${l.time_slot_id}`;
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return map;
  }, [lessons]);

  if (slots.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Слоты времени не настроены" : "Слот-ҳои вақт танзим нашудаанд"}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <table className="w-full min-w-[820px] border-collapse text-left">
        <thead>
          <tr>
            <th className="w-[100px] px-3 py-2.5 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
              {isRu ? "Время" : "Вақт"}
            </th>
            {WEEKDAYS.map((d) => (
              <th key={d.key} className="px-3 py-2.5 text-[11.5px] font-bold" style={{ color: "hsl(var(--foreground))", borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))" }}>
                {isRu ? d.ru : d.tg}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot.id}>
              <td className="px-3 py-2 text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
                {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
              </td>
              {WEEKDAYS.map((d) => {
                const cell = grid.get(`${d.key}-${slot.id}`) ?? [];
                return (
                  <td key={d.key} className="p-1.5 align-top" style={{ borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))", minWidth: 140 }}>
                    {cell.map((l) => (
                      <div key={l.id} className="mb-1 rounded-lg px-2 py-1.5 last:mb-0" style={{ background: "hsl(217 91% 60% / 0.1)", border: "1px solid hsl(217 91% 60% / 0.3)" }}>
                        <p className="truncate text-[11px] font-bold" style={{ color: "hsl(217 80% 40%)" }}>{subjectById.get(l.subject_id) ?? l.subject_id}</p>
                        {axis !== "group" && (
                          <p className="truncate text-[10px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{groupNameById.get(l.group_id) ?? l.group_id}</p>
                        )}
                        {axis !== "teacher" && (
                          <p className="truncate text-[10px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{teacherById.get(l.teacher_id) ?? l.teacher_id}</p>
                        )}
                        {axis !== "room" && (
                          <p className="truncate text-[10px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{l.classroom_id ? (roomById.get(l.classroom_id) ?? l.classroom_id) : "—"}</p>
                        )}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
