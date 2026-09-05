// Smart Scheduler — placement scoring and room matching
import type {
  AssignmentUnit,
  Classroom,
  ClassroomType,
  ConflictReason,
  LessonKind,
  SchedulingRules,
  Slot,
  Weekday,
} from "./_types.ts";

// ── Room type matching ───────────────────────────────────────────
// lecture  → only lecture halls
// lab      → laboratory or computer rooms
// seminar  → lecture or seminar rooms (anywhere except sport/other)
export function roomTypeMatch(roomType: ClassroomType, kind: LessonKind): boolean {
  switch (kind) {
    case "lecture": return roomType === "lecture";
    case "lab":     return roomType === "laboratory" || roomType === "computer";
    case "seminar": return roomType === "lecture" || roomType === "seminar";
  }
}

export function getValidRooms(
  classrooms: Classroom[],
  kind: LessonKind,
  roomBusy: Set<string>,
  weekday: Weekday,
  slotId: string,
): Classroom[] {
  return classrooms.filter(
    (c) =>
      roomTypeMatch(c.type, kind) &&
      !roomBusy.has(`${c.id}:${weekday}:${slotId}`),
  );
}

// ── Priority (most constrained first) ───────────────────────────
export function computePriority(unit: AssignmentUnit, classrooms: Classroom[]): number {
  const validRoomCount = classrooms.filter((c) => roomTypeMatch(c.type, unit.kind)).length;
  // Fewer valid room types = higher priority (schedule first)
  return 1000 - validRoomCount;
}

// ── Placement scoring ────────────────────────────────────────────
export interface ScoreContext {
  weekday: Weekday;
  slot: Slot;
  room: Classroom;
  unit: AssignmentUnit;
  dayCount: Map<Weekday, number>;
  subjectOnDay: Map<Weekday, Set<string>>;
  teacherOnDay: Map<Weekday, Map<string, number>>;
  totalWeekdays: number;
  totalUnits: number;
  rules: SchedulingRules;
  /** Highest slot_number among the slots actually being scheduled into —
   *  replaces a hardcoded "5 slots/day" assumption in the morning-preference term. */
  maxSlotNumber: number;
}

export function scoreCandidate(ctx: ScoreContext): number {
  let s = 100;

  // S1: Day load balance — prefer less loaded days
  const maxPerDay = Math.ceil(ctx.totalUnits / ctx.totalWeekdays);
  const curLoad = ctx.dayCount.get(ctx.weekday) ?? 0;
  s += (maxPerDay - curLoad) * ctx.rules.day_balance_weight;

  // S2: Subject spread — penalise same subject twice on same day
  if (ctx.subjectOnDay.get(ctx.weekday)?.has(ctx.unit.subject_id)) {
    s -= ctx.rules.subject_spread_penalty;
  }

  // S3: Slot preference — earlier slots slightly preferred (morning is better).
  // Scaled to the real number of slots/day instead of an assumed fixed count.
  s += Math.max(0, (ctx.maxSlotNumber - ctx.slot.slot_number)) * ctx.rules.morning_preference_weight;

  // S4: Exact room type match bonus (seminar in seminar > seminar in lecture hall)
  const exactMatch =
    (ctx.unit.kind === "lecture" && ctx.room.type === "lecture") ||
    (ctx.unit.kind === "seminar" && ctx.room.type === "seminar") ||
    (ctx.unit.kind === "lab" &&
      (ctx.room.type === "laboratory" || ctx.room.type === "computer"));
  if (exactMatch) s += ctx.rules.exact_room_match_bonus;

  // S5: Teacher overload penalty — penalise heavy teacher days
  const teacherDayLoad =
    ctx.teacherOnDay.get(ctx.weekday)?.get(ctx.unit.teacher_id) ?? 0;
  s -= teacherDayLoad * ctx.rules.teacher_overload_penalty;

  return s;
}

// ── Conflict messages (Tajik) ────────────────────────────────────
const KIND_TG: Record<LessonKind, string> = {
  lecture: "лексия",
  seminar: "семинар",
  lab:     "лаб",
};

export function buildConflictMessage(
  subject_name: string | null,
  teacher_name: string | null,
  kind: LessonKind,
  reason: ConflictReason,
): string {
  const subj    = subject_name ?? "—";
  const teacher = teacher_name ?? "—";
  const kindTg  = KIND_TG[kind];

  switch (reason.type) {
    case "no_valid_classroom":
      return `${subj} (${kindTg}): мутобиқ синфхона вуҷуд надорад`;
    case "teacher_fully_booked":
      return `${subj} (${kindTg}): омӯзгор ${teacher} — ҳама ${reason.tried} слот банд`;
    case "no_slots_remaining":
      return `${subj}: ҷой кофӣ нест (${reason.needed} лозим, ${reason.capacity} мавҷуд)`;
    case "group_fully_booked":
      return `${subj}: гурӯҳ пур — ҳама слотҳо ишғол`;
    case "all_rooms_taken":
      return `${subj} (${kindTg}): барои ин слот ҳама синфхонаҳои мутобиқ банд`;
    case "availability_exhausted":
      return `${subj} (${kindTg}): дастрасии эъломшудаи омӯзгор ${teacher} бо вақтҳои холии гурӯҳ мувофиқат намекунад`;
  }
}
