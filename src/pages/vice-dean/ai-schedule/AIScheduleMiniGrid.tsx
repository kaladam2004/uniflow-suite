import { useMemo } from "react";
import { Clock, UserCheck, MapPin, Users2 } from "lucide-react";
import i18n from "@/i18n";
import {
  WEEKDAYS, todayWeekdayKey, KIND_STYLE, KIND_LABEL, MAX_CARDS_PER_CELL,
  type AIScheduleLesson, type TimeSlot,
} from "./useAIScheduleData";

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

/** Read-only weekly grid, shared by Week View and every By-X drill-down —
 *  one rendering of the same real schedule_lessons rows, sliced differently
 *  per caller. Same visual language as AIScheduleOverviewPage.tsx's grid
 *  (colored lesson-kind cards, sticky time column, today-highlight, dashed
 *  empty cells) so every schedule grid in the AI Schedule Center matches. */
export function AIScheduleMiniGrid({ lessons, slots, subjectById, teacherById, roomById, groupNameById, axis }: Props) {
  const isRu = i18n.language === "ru";
  const todayKey = todayWeekdayKey();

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
    <div className="overflow-x-auto rounded-2xl print:overflow-visible print:border-none print:shadow-none" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <table className="w-full min-w-[900px] print:min-w-0 border-collapse text-left text-[11px] print:text-[9px]">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 w-[104px] print:w-[60px] px-3 py-3 print:px-1 print:py-1" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
              <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                {isRu ? "Время" : "Вақт"}
              </span>
            </th>
            {WEEKDAYS.map((d) => {
              const isToday = d.key === todayKey;
              return (
                <th
                  key={d.key}
                  className="px-3 py-2.5 print:px-1 print:py-1"
                  style={{
                    borderBottom: "1px solid hsl(var(--border))",
                    borderLeft: "1px solid hsl(var(--border))",
                    background: isToday ? "hsl(217 91% 60% / 0.07)" : undefined,
                  }}
                >
                  <p className="flex items-center gap-1.5 text-[11.5px] print:text-[9px] font-bold" style={{ color: isToday ? "hsl(217 80% 42%)" : "hsl(var(--foreground))" }}>
                    {isRu ? d.ru : d.tg}
                    {isToday && <span className="h-1.5 w-1.5 rounded-full" style={{ background: "hsl(217 91% 60%)" }} />}
                  </p>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot.id}>
              <td className="sticky left-0 z-10 px-3 py-2.5 align-top" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(217 80% 48%)" }} />
                  <span className="text-[11.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{slot.start_time.slice(0, 5)}</span>
                </div>
                <span className="text-[9.5px] tabular-nums ml-[18px]" style={{ color: "hsl(var(--muted-foreground))" }}>{slot.end_time.slice(0, 5)}</span>
              </td>
              {WEEKDAYS.map((d) => {
                const cell = grid.get(`${d.key}-${slot.id}`) ?? [];
                const isToday = d.key === todayKey;
                const visible = cell.slice(0, MAX_CARDS_PER_CELL);
                const overflow = cell.length - visible.length;
                return (
                  <td
                    key={d.key}
                    className="p-1.5 align-top min-w-[150px] print:min-w-[80px] print:p-0.5"
                    style={{
                      borderBottom: "1px solid hsl(var(--border))",
                      borderLeft: "1px solid hsl(var(--border))",
                      background: isToday ? "hsl(217 91% 60% / 0.025)" : undefined,
                    }}
                  >
                    {cell.length === 0 ? (
                      <div className="h-full min-h-[62px] rounded-xl" style={{ border: "1.5px dashed hsl(var(--border))" }} />
                    ) : (
                      <div className="space-y-1">
                        {visible.map((l) => {
                          const ks = KIND_STYLE[l.lesson_kind] ?? KIND_STYLE.lecture;
                          const kindLabel = KIND_LABEL[l.lesson_kind] ?? KIND_LABEL.lecture;
                          return (
                            <div key={l.id} className="rounded-xl p-2 transition-all duration-200 hover:scale-[1.03] hover:shadow-md cursor-pointer" style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
                              <span className="text-[8.5px] print:text-[7px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{isRu ? kindLabel.ru : kindLabel.tg}</span>
                              <p className="mt-0.5 truncate text-[11px] print:text-[8px] print:whitespace-normal font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
                                {subjectById.get(l.subject_id) ?? l.subject_id}
                              </p>
                              {axis !== "group" && (
                                <div className="mt-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                  <Users2 className="h-2.5 w-2.5 flex-shrink-0" />
                                  <span className="truncate text-[9.5px] font-medium">{groupNameById.get(l.group_id) ?? l.group_id}</span>
                                </div>
                              )}
                              {axis !== "teacher" && (
                                <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                  <UserCheck className="h-2.5 w-2.5 flex-shrink-0" />
                                  <span className="truncate text-[9.5px] font-medium">{teacherById.get(l.teacher_id) ?? l.teacher_id}</span>
                                </div>
                              )}
                              {axis !== "room" && (
                                <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                  <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
                                  <span className="truncate text-[9.5px] font-medium">{l.classroom_id ? (roomById.get(l.classroom_id) ?? l.classroom_id) : "—"}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        {overflow > 0 && (
                          <p className="px-1 text-[10px] font-bold" style={{ color: "hsl(217 80% 48%)" }}>
                            +{overflow} {isRu ? "ещё" : "боз"}
                          </p>
                        )}
                      </div>
                    )}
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
