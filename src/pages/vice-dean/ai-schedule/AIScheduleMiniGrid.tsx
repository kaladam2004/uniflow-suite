import { useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Clock, UserCheck, MapPin, Users2, AlertTriangle } from "lucide-react";
import { DndContext, DragOverlay, useDraggable, useDroppable, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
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
  /** Turns on drag-and-drop day/time editing (Week View only — every other
   *  caller of this grid stays read-only by simply not passing this prop).
   *  Called after a real drop on a different cell; the caller owns the
   *  optimistic update + RPC call + revert, this component only reports the
   *  gesture and previews teacher/room/group double-booking client-side
   *  while dragging (same scope as SchedulePage.tsx's DnD editor — the
   *  server-side RPC is still the authoritative check). */
  editable?: boolean;
  onMove?: (lesson: AIScheduleLesson, weekday: string, timeSlotId: string) => void;
  /** Lesson ids currently staged (moved locally, not yet saved) — rendered
   *  with a dashed "unsaved" outline so a vice-dean can see at a glance
   *  which cards are pending Save/Cancel before anything actually persists. */
  pendingIds?: Set<string>;
}

/** Read-only weekly grid, shared by Week View and every By-X drill-down —
 *  one rendering of the same real schedule_lessons rows, sliced differently
 *  per caller. Same visual language as AIScheduleOverviewPage.tsx's grid
 *  (colored lesson-kind cards, sticky time column, today-highlight, dashed
 *  empty cells) so every schedule grid in the AI Schedule Center matches. */
export function AIScheduleMiniGrid({ lessons, slots, subjectById, teacherById, roomById, groupNameById, axis, editable, onMove, pendingIds }: Props) {
  const isRu = i18n.language === "ru";
  const todayKey = todayWeekdayKey();
  const [activeLesson, setActiveLesson] = useState<AIScheduleLesson | null>(null);

  const grid = useMemo(() => {
    const map = new Map<string, AIScheduleLesson[]>();
    for (const l of lessons) {
      const key = `${l.weekday}-${l.time_slot_id}`;
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return map;
  }, [lessons]);

  // Busy-by-teacher / busy-by-room / busy-by-group maps, keyed exactly like
  // SchedulePage.tsx's cellMap — used only for the instant client-side
  // drag-hover preview (real double-booking prevention is the DB's unique
  // indexes, enforced authoritatively by the move_schedule_lesson RPC).
  const busyMap = useMemo(() => {
    const m = new Map<string, AIScheduleLesson[]>();
    const add = (k: string, l: AIScheduleLesson) => m.set(k, [...(m.get(k) ?? []), l]);
    for (const l of lessons) {
      add(`t|${l.teacher_id}|${l.weekday}|${l.time_slot_id}`, l);
      if (l.classroom_id) add(`r|${l.classroom_id}|${l.weekday}|${l.time_slot_id}`, l);
      add(`g|${l.group_id}|${l.weekday}|${l.time_slot_id}`, l);
    }
    return m;
  }, [lessons]);

  const table = slots.length === 0 ? (
    <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Слоты времени не настроены" : "Слот-ҳои вақт танзим нашудаанд"}</p>
    </div>
  ) : (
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
                const cellProps = {
                  key: d.key,
                  className: "p-1.5 align-top min-w-[150px] print:min-w-[80px] print:p-0.5",
                  style: {
                    borderBottom: "1px solid hsl(var(--border))",
                    borderLeft: "1px solid hsl(var(--border))",
                    background: isToday ? "hsl(217 91% 60% / 0.025)" : undefined,
                  } as CSSProperties,
                };
                const body = cell.length === 0 ? (
                  <div className="h-full min-h-[62px] rounded-xl" style={{ border: "1.5px dashed hsl(var(--border))" }} />
                ) : (
                  <div className="space-y-1">
                    {visible.map((l) =>
                      editable ? (
                        <DraggableLessonCard key={l.id} lesson={l} isRu={isRu} axis={axis} subjectById={subjectById} teacherById={teacherById} roomById={roomById} groupNameById={groupNameById} pending={pendingIds?.has(l.id)} />
                      ) : (
                        <LessonCardView key={l.id} lesson={l} isRu={isRu} axis={axis} subjectById={subjectById} teacherById={teacherById} roomById={roomById} groupNameById={groupNameById} />
                      ),
                    )}
                    {overflow > 0 && (
                      <p className="px-1 text-[10px] font-bold" style={{ color: "hsl(217 80% 48%)" }}>
                        +{overflow} {isRu ? "ещё" : "боз"}
                      </p>
                    )}
                  </div>
                );
                return editable ? (
                  <DropCell {...cellProps} weekday={d.key} timeSlotId={slot.id} activeLesson={activeLesson} busyMap={busyMap} isRu={isRu}>
                    {body}
                  </DropCell>
                ) : (
                  <td {...cellProps}>{body}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (!editable) return table;

  const handleDragStart = (e: DragStartEvent) => {
    setActiveLesson((e.active.data.current?.lesson as AIScheduleLesson | undefined) ?? null);
  };
  const handleDragEnd = (e: DragEndEvent) => {
    setActiveLesson(null);
    if (!e.over) return;
    const lesson = e.active.data.current?.lesson as AIScheduleLesson | undefined;
    const [weekday, timeSlotId] = (e.over.id as string).split("|");
    if (!lesson || (lesson.weekday === weekday && lesson.time_slot_id === timeSlotId)) return;
    onMove?.(lesson, weekday, timeSlotId);
  };

  return (
    <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      {table}
      <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.3,0,0,1)" }}>
        {activeLesson ? <LessonCardOverlay lesson={activeLesson} isRu={isRu} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

interface CardViewProps {
  lesson: AIScheduleLesson;
  isRu: boolean;
  axis?: "group" | "teacher" | "room";
  subjectById: Map<string, string>;
  teacherById: Map<string, string>;
  roomById: Map<string, string>;
  groupNameById: Map<string, string>;
}

function cardVisual(lesson: AIScheduleLesson, isRu: boolean, axis: CardViewProps["axis"], subjectById: Map<string, string>, teacherById: Map<string, string>, roomById: Map<string, string>, groupNameById: Map<string, string>) {
  const ks = KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture;
  const kindLabel = KIND_LABEL[lesson.lesson_kind] ?? KIND_LABEL.lecture;
  return (
    <>
      <span className="text-[8.5px] print:text-[7px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{isRu ? kindLabel.ru : kindLabel.tg}</span>
      <p className="mt-0.5 truncate text-[11px] print:text-[8px] print:whitespace-normal font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
        {subjectById.get(lesson.subject_id) ?? lesson.subject_id}
      </p>
      {axis !== "group" && (
        <div className="mt-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          <Users2 className="h-2.5 w-2.5 flex-shrink-0" />
          <span className="truncate text-[9.5px] font-medium">{groupNameById.get(lesson.group_id) ?? lesson.group_id}</span>
        </div>
      )}
      {axis !== "teacher" && (
        <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          <UserCheck className="h-2.5 w-2.5 flex-shrink-0" />
          <span className="truncate text-[9.5px] font-medium">{teacherById.get(lesson.teacher_id) ?? lesson.teacher_id}</span>
        </div>
      )}
      {axis !== "room" && (
        <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
          <span className="truncate text-[9.5px] font-medium">{lesson.classroom_id ? (roomById.get(lesson.classroom_id) ?? lesson.classroom_id) : "—"}</span>
        </div>
      )}
    </>
  );
}

/** Static (non-editable) card — every read-only grid (Overview, By-group/
 *  teacher/room) keeps rendering exactly this, byte-for-byte unchanged. */
function LessonCardView({ lesson, isRu, axis, subjectById, teacherById, roomById, groupNameById }: CardViewProps) {
  const ks = KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture;
  return (
    <div className="rounded-xl p-2 transition-all duration-200 hover:scale-[1.03] hover:shadow-md cursor-pointer" style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
      {cardVisual(lesson, isRu, axis, subjectById, teacherById, roomById, groupNameById)}
    </div>
  );
}

/** Draggable card for Week View's live editor — same visual, plus @dnd-kit
 *  drag handlers, ported directly from SchedulePage.tsx's LCard. `pending`
 *  marks a card that's been moved locally but not yet Saved (dashed amber
 *  outline + dot), so Save/Cancel's scope is visible at a glance. */
function DraggableLessonCard({ lesson, isRu, axis, subjectById, teacherById, roomById, groupNameById, pending }: CardViewProps & { pending?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lesson.id, data: { lesson } });
  const ks = KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture;
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="relative rounded-xl p-2 transition-shadow duration-150 hover:shadow-md"
      style={{
        background: ks.bg,
        border: pending ? "1.5px dashed hsl(38 92% 50%)" : `1px solid ${ks.border}`,
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.15 : 1,
        cursor: isDragging ? "grabbing" : "grab",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      {pending && <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full" style={{ background: "hsl(38 92% 50%)" }} />}
      {cardVisual(lesson, isRu, axis, subjectById, teacherById, roomById, groupNameById)}
    </div>
  );
}

function LessonCardOverlay({ lesson, isRu }: { lesson: AIScheduleLesson; isRu: boolean }) {
  const ks = KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture;
  const kindLabel = KIND_LABEL[lesson.lesson_kind] ?? KIND_LABEL.lecture;
  return (
    <div className="rounded-xl p-2 w-[160px]" style={{ background: ks.bg, border: `1px solid ${ks.border}`, boxShadow: "var(--md-elev-4)", opacity: 0.96, cursor: "grabbing" }}>
      <span className="text-[8.5px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{isRu ? kindLabel.ru : kindLabel.tg}</span>
      <p className="mt-0.5 text-[11px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>—</p>
    </div>
  );
}

interface DropCellProps extends HTMLAttributes<HTMLTableCellElement> {
  weekday: string;
  timeSlotId: string;
  activeLesson: AIScheduleLesson | null;
  busyMap: Map<string, AIScheduleLesson[]>;
  isRu: boolean;
  children: ReactNode;
}

/** Droppable cell for Week View's live editor — highlights green while a
 *  card is dragged over an empty/valid slot, red with a reason icon if the
 *  drop would double-book the dragged lesson's teacher/room/group. Client
 *  preview only (mirrors SchedulePage.tsx's DropCell); the move_schedule_lesson
 *  RPC is the real, authoritative check at drop time. */
function DropCell({ weekday, timeSlotId, activeLesson, busyMap, isRu, children, style, ...rest }: DropCellProps) {
  const id = `${weekday}|${timeSlotId}`;
  const { isOver, setNodeRef } = useDroppable({ id });

  const wouldConflict = useMemo(() => {
    if (!activeLesson || !isOver) return false;
    const tKey = `t|${activeLesson.teacher_id}|${weekday}|${timeSlotId}`;
    if ((busyMap.get(tKey) ?? []).some((l) => l.id !== activeLesson.id)) return true;
    if (activeLesson.classroom_id) {
      const rKey = `r|${activeLesson.classroom_id}|${weekday}|${timeSlotId}`;
      if ((busyMap.get(rKey) ?? []).some((l) => l.id !== activeLesson.id)) return true;
    }
    const gKey = `g|${activeLesson.group_id}|${weekday}|${timeSlotId}`;
    if ((busyMap.get(gKey) ?? []).some((l) => l.id !== activeLesson.id)) return true;
    return false;
  }, [activeLesson, isOver, weekday, timeSlotId, busyMap]);

  return (
    <td
      ref={setNodeRef}
      {...rest}
      style={{
        ...style,
        outline: wouldConflict ? "1.5px solid hsl(0 84% 52% / 0.6)" : isOver ? "1.5px solid hsl(217 91% 60% / 0.5)" : undefined,
        background: wouldConflict ? "hsl(0 84% 52% / 0.08)" : isOver ? "hsl(217 91% 60% / 0.06)" : (style as CSSProperties | undefined)?.background,
        position: "relative",
      }}
    >
      {children}
      {isOver && wouldConflict && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1">
          <AlertTriangle className="h-4 w-4" style={{ color: "hsl(0 84% 44%)" }} />
          <span className="rounded px-1 text-[8.5px] font-bold" style={{ background: "hsl(var(--card))", color: "hsl(0 84% 44%)" }}>
            {isRu ? "Конфликт" : "Ихтилоф"}
          </span>
        </div>
      )}
    </td>
  );
}
