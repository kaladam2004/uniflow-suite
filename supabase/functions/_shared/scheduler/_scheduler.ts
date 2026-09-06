// Smart Scheduler — Greedy CSP with two-pass backtracking
// Pass 1: Strict (all soft constraints active, teacher daily limit enforced)
// Pass 2: Relaxed (soft constraints relaxed for previously failed units)
import type {
  AssignmentUnit,
  AvailabilityWindow,
  Classroom,
  ConflictDetail,
  ConflictReason,
  DayGapDetail,
  ExistingLesson,
  LessonKind,
  PlacedLesson,
  SchedulerInput,
  SchedulerOutput,
  SchedulingRules,
  Slot,
  TeacherLoad,
  Weekday,
} from "./_types.ts";

// A teacher with no declared windows for a weekday is unconstrained that day —
// declaring availability is opt-in, not everyone has filled it in yet.
function fitsAvailability(
  teacherId: string, weekday: Weekday, slot: Slot,
  availability: Record<string, AvailabilityWindow[]>,
): boolean {
  const windows = availability[`${teacherId}:${weekday}`];
  if (!windows || windows.length === 0) return true;
  return windows.some((w) => slot.start_time >= w.start_time && slot.end_time <= w.end_time);
}
import {
  buildConflictMessage,
  computePriority,
  countDayGaps,
  getValidRooms,
  roomTypeMatch,
  scoreCandidate,
} from "./_scoring.ts";

// ────────────────────────────────────────────────────────────────
// Expand teacher_loads → individual AssignmentUnit[]
// lecture_hours=2 → two lecture units
// seminar_hours=1 → one seminar unit
// lab_hours=1     → one lab unit
// ────────────────────────────────────────────────────────────────
function expandLoads(loads: TeacherLoad[]): AssignmentUnit[] {
  const units: AssignmentUnit[] = [];
  for (const load of loads) {
    const kinds: Array<[LessonKind, number]> = [
      ["lecture", load.lecture_hours],
      ["seminar", load.seminar_hours],
      ["lab",     load.lab_hours],
    ];
    for (const [kind, count] of kinds) {
      const n = Math.max(0, Math.round(count));
      for (let i = 0; i < n; i++) {
        units.push({
          unit_id:      `${load.load_id}:${kind}:${i}`,
          load_id:      load.load_id,
          teacher_id:   load.teacher_id,
          subject_id:   load.subject_id,
          subject_name: load.subject_name,
          subject_code: load.subject_code,
          teacher_name: load.teacher_name,
          kind,
          priority: 0, // computed below
        });
      }
    }
  }
  return units;
}

// ────────────────────────────────────────────────────────────────
// Sort by most-constrained-first (fewest valid room types = higher priority)
// ────────────────────────────────────────────────────────────────
function prioritizeUnits(units: AssignmentUnit[], classrooms: Classroom[]): AssignmentUnit[] {
  for (const u of units) u.priority = computePriority(u, classrooms);
  return units.sort((a, b) => b.priority - a.priority);
}

// ────────────────────────────────────────────────────────────────
// Candidate finder — returns first/best (weekday, slot, room) triple
// strict=true  → enforce MAX_TEACHER_DAILY, full scoring
// strict=false → ignore teacher daily limit, zero scoring (first valid wins)
// ────────────────────────────────────────────────────────────────
interface Candidate {
  weekday: Weekday;
  slot: Slot;
  room: Classroom;
  score: number;
}

/** Shift/compactness context threaded into scoring. Optional so existing
 *  single-shift callers behave exactly as before. */
interface ShiftContext {
  slotNumbersByDay?: Map<Weekday, Set<number>>;
  daySlotNumbers?: number[];
  slotShift?: Record<string, "shift1" | "shift2">;
  preferredShift?: "shift1" | "shift2" | null;
}

function findCandidates(
  unit: AssignmentUnit,
  weekdays: Weekday[],
  slots: Slot[],
  classrooms: Classroom[],
  groupBusy: Set<string>,
  teacherBusy: Set<string>,
  roomBusy: Set<string>,
  teacherOnDay: Map<Weekday, Map<string, number>>,
  dayCount: Map<Weekday, number>,
  subjectOnDay: Map<Weekday, Set<string>>,
  totalUnits: number,
  strict: boolean,
  rules: SchedulingRules,
  availability: Record<string, AvailabilityWindow[]>,
  shiftCtx: ShiftContext = {},
): Candidate[] {
  const result: Candidate[] = [];
  // Dynamic "end of morning" pivot — was hardcoded to 5 regardless of how many
  // slots a faculty actually configures per day; now derived from the real slot set.
  const maxSlotNumber = slots.length > 0 ? Math.max(...slots.map((s) => s.slot_number)) : 1;

  for (const weekday of weekdays) {
    // Teacher daily limit (strict pass only)
    if (strict) {
      const tDayLoad = teacherOnDay.get(weekday)?.get(unit.teacher_id) ?? 0;
      if (tDayLoad >= rules.max_teacher_daily) continue;
      // Group daily limit — was fetched from scheduling_rules but never
      // actually enforced anywhere; now applied the same way as the
      // teacher's own daily cap (strict pass only, relaxed in pass 2).
      const gDayLoad = dayCount.get(weekday) ?? 0;
      if (gDayLoad >= rules.max_group_daily) continue;
    }

    for (const slot of slots) {
      // C0: Teacher availability (hard constraint — see fitsAvailability)
      if (!fitsAvailability(unit.teacher_id, weekday, slot, availability)) continue;
      // C1: Group conflict
      if (groupBusy.has(`${weekday}:${slot.id}`)) continue;
      // C2: Teacher conflict
      if (teacherBusy.has(`${unit.teacher_id}:${weekday}:${slot.id}`)) continue;

      // C3 + C4: Room availability + type match
      const validRooms = getValidRooms(classrooms, unit.kind, roomBusy, weekday, slot.id);
      if (validRooms.length === 0) continue;

      for (const room of validRooms) {
        const score = strict
          ? scoreCandidate({
              weekday, slot, room, unit,
              dayCount, subjectOnDay, teacherOnDay,
              totalWeekdays: weekdays.length, totalUnits, rules, maxSlotNumber,
              occupiedSlotNumbers: shiftCtx.slotNumbersByDay?.get(weekday) ?? new Set<number>(),
              daySlotNumbers: shiftCtx.daySlotNumbers,
              slotShift: shiftCtx.slotShift?.[slot.id],
              preferredShift: shiftCtx.preferredShift ?? null,
            })
          : 0;
        result.push({ weekday, slot, room, score });
      }
    }
  }

  return result;
}


// ────────────────────────────────────────────────────────────────
// Detect reason when a unit cannot be placed
// ────────────────────────────────────────────────────────────────
function detectConflictReason(
  unit: AssignmentUnit,
  classrooms: Classroom[],
  weekdays: Weekday[],
  slots: Slot[],
  groupBusy: Set<string>,
  teacherBusy: Set<string>,
  roomBusy: Set<string>,
  teacherOnDay: Map<Weekday, Map<string, number>>,
  totalUnits: number,
  availability: Record<string, AvailabilityWindow[]>,
): ConflictReason {
  const capacity = weekdays.length * slots.length;

  // Check if ANY room matches the kind
  const typeMatched = classrooms.filter((c) => roomTypeMatch(c.type, unit.kind));
  if (typeMatched.length === 0) {
    return { type: "no_valid_classroom", kind: unit.kind, available_rooms: 0 };
  }

  // Check if group has any free slot at all
  const freeGroupSlots = weekdays.flatMap((w) =>
    slots.filter((s) => !groupBusy.has(`${w}:${s.id}`)),
  );
  if (freeGroupSlots.length === 0) {
    return { type: "group_fully_booked" };
  }

  // Check if teacher has any free slot that also fits their declared availability
  let teacherFreeSlots = 0;
  let teacherFreeSlotsIgnoringAvailability = 0;
  for (const w of weekdays) {
    for (const s of slots) {
      if (
        !teacherBusy.has(`${unit.teacher_id}:${w}:${s.id}`) &&
        !groupBusy.has(`${w}:${s.id}`)
      ) {
        teacherFreeSlotsIgnoringAvailability++;
        if (fitsAvailability(unit.teacher_id, w, s, availability)) teacherFreeSlots++;
      }
    }
  }
  if (teacherFreeSlotsIgnoringAvailability === 0) {
    return { type: "teacher_fully_booked", tried: weekdays.length * slots.length };
  }
  if (teacherFreeSlots === 0) {
    return { type: "availability_exhausted" };
  }

  // Available slots but rooms all taken
  return { type: "all_rooms_taken" };
}

// ────────────────────────────────────────────────────────────────
// Mutate state after a successful placement
// ────────────────────────────────────────────────────────────────
function commitPlacement(
  lesson: PlacedLesson,
  unit: AssignmentUnit,
  groupBusy: Set<string>,
  teacherBusy: Set<string>,
  roomBusy: Set<string>,
  dayCount: Map<Weekday, number>,
  subjectOnDay: Map<Weekday, Set<string>>,
  teacherOnDay: Map<Weekday, Map<string, number>>,
): void {
  groupBusy.add(`${lesson.weekday}:${lesson.time_slot_id}`);
  teacherBusy.add(`${unit.teacher_id}:${lesson.weekday}:${lesson.time_slot_id}`);
  roomBusy.add(`${lesson.classroom_id}:${lesson.weekday}:${lesson.time_slot_id}`);
  dayCount.set(lesson.weekday, (dayCount.get(lesson.weekday) ?? 0) + 1);
  subjectOnDay.get(lesson.weekday)?.add(unit.subject_id);
  const tMap = teacherOnDay.get(lesson.weekday)!;
  tMap.set(unit.teacher_id, (tMap.get(unit.teacher_id) ?? 0) + 1);
}

function makePlacedLesson(unit: AssignmentUnit, c: Candidate): PlacedLesson {
  return {
    weekday:         c.weekday,
    time_slot_id:    c.slot.id,
    slot_number:     c.slot.slot_number,
    start_time:      c.slot.start_time.slice(0, 5),
    end_time:        c.slot.end_time.slice(0, 5),
    subject_id:      unit.subject_id,
    teacher_id:      unit.teacher_id,
    classroom_id:    c.room.id,
    lesson_kind:     unit.kind,
    week_type:       "weekly",
    teacher_name:    unit.teacher_name,
    subject_name:    unit.subject_name,
    subject_code:    unit.subject_code,
    classroom_label: c.room.label,
  };
}

// ────────────────────────────────────────────────────────────────
// Pass 3 — compaction / gap elimination
// Local improvement step: walk each weekday's lessons in slot order and pull
// every lesson to the earliest free slot of that day, keeping ALL hard
// constraints (group / teacher / room collision, room type, availability).
// This is what turns "lesson → EMPTY → lesson" into a contiguous block; a
// gap only survives when no earlier slot is feasible, and that surviving gap
// is reported with its reason instead of being hidden.
// ────────────────────────────────────────────────────────────────
interface CompactionState {
  slots: Slot[];
  weekdays: Weekday[];
  classrooms: Classroom[];
  availability: Record<string, AvailabilityWindow[]>;
  groupBusy: Set<string>;
  teacherBusy: Set<string>;
  roomBusy: Set<string>;
  slotNumbersByDay: Map<Weekday, Set<number>>;
  /** Compaction never moves a lesson across shifts — a group's day is
   *  compacted inside its own shift window only. */
  slotShift?: Record<string, "shift1" | "shift2">;
}

function compactDays(placed: PlacedLesson[], st: CompactionState): number {
  const ordered = [...st.slots].sort((a, b) => a.slot_number - b.slot_number);
  const roomById = new Map(st.classrooms.map((c) => [c.id, c]));
  let moves = 0;

  for (let round = 0; round < 3; round++) {
    let movedThisRound = 0;

    for (const weekday of st.weekdays) {
      const dayLessons = placed
        .filter((l) => l.weekday === weekday)
        .sort((a, b) => a.slot_number - b.slot_number);
      if (dayLessons.length === 0) continue;

      for (const lesson of dayLessons) {
        for (const target of ordered) {
          if (target.slot_number >= lesson.slot_number) break;
          if (st.slotShift && st.slotShift[target.id] !== st.slotShift[lesson.time_slot_id]) continue;
          if (st.groupBusy.has(`${weekday}:${target.id}`)) continue;
          if (st.teacherBusy.has(`${lesson.teacher_id}:${weekday}:${target.id}`)) continue;
          if (!fitsAvailability(lesson.teacher_id, weekday, target, st.availability)) continue;

          // Keep the same room when it's free there, otherwise find another
          // type-compatible free room.
          let room = roomById.get(lesson.classroom_id) ?? null;
          if (!room || st.roomBusy.has(`${room.id}:${weekday}:${target.id}`) ||
              !roomTypeMatch(room.type, lesson.lesson_kind)) {
            room = getValidRooms(st.classrooms, lesson.lesson_kind, st.roomBusy, weekday, target.id)[0] ?? null;
          }
          if (!room) continue;

          // Release old placement
          st.groupBusy.delete(`${weekday}:${lesson.time_slot_id}`);
          st.teacherBusy.delete(`${lesson.teacher_id}:${weekday}:${lesson.time_slot_id}`);
          st.roomBusy.delete(`${lesson.classroom_id}:${weekday}:${lesson.time_slot_id}`);
          st.slotNumbersByDay.get(weekday)?.delete(lesson.slot_number);

          // Apply new placement
          lesson.time_slot_id = target.id;
          lesson.slot_number  = target.slot_number;
          lesson.start_time   = target.start_time.slice(0, 5);
          lesson.end_time     = target.end_time.slice(0, 5);
          lesson.classroom_id = room.id;
          lesson.classroom_label = room.label;

          st.groupBusy.add(`${weekday}:${target.id}`);
          st.teacherBusy.add(`${lesson.teacher_id}:${weekday}:${target.id}`);
          st.roomBusy.add(`${room.id}:${weekday}:${target.id}`);
          st.slotNumbersByDay.get(weekday)?.add(target.slot_number);
          moves++; movedThisRound++;
          break;
        }
      }
    }

    if (movedThisRound === 0) break;
  }

  return moves;
}

// ────────────────────────────────────────────────────────────────
// Main entry point
// ────────────────────────────────────────────────────────────────

export function runSmartScheduler(input: SchedulerInput): SchedulerOutput {
  const { loads, slots, classrooms, weekdays, existing, groupExisting, mode, rules, availability } = input;
  const slotShift = input.slotShift;
  const preferredShift = input.preferredShift ?? null;

  // ── Busy-slot indices ──
  const teacherBusy  = new Set<string>(); // "teacher_id:weekday:slot_id"
  const roomBusy     = new Set<string>(); // "room_id:weekday:slot_id"
  const groupBusy    = new Set<string>(); // "weekday:slot_id"
  const dayCount     = new Map<Weekday, number>(weekdays.map((w) => [w, 0]));
  const subjectOnDay = new Map<Weekday, Set<string>>(weekdays.map((w) => [w, new Set()]));
  const teacherOnDay = new Map<Weekday, Map<string, number>>(
    weekdays.map((w) => [w, new Map()]),
  );
  // Slot numbers the group itself occupies per day — drives the compactness term.
  const slotNumbersByDay = new Map<Weekday, Set<number>>(weekdays.map((w) => [w, new Set<number>()]));
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const daySlotNumbers = slots.map((s) => s.slot_number).sort((a, b) => a - b);

  // Pre-populate from other groups' existing lessons
  for (const ex of existing) {
    if (ex.teacher_id)   teacherBusy.add(`${ex.teacher_id}:${ex.weekday}:${ex.time_slot_id}`);
    if (ex.classroom_id) roomBusy.add(`${ex.classroom_id}:${ex.weekday}:${ex.time_slot_id}`);
  }

  // Incremental mode: also treat this group's existing lessons as occupied
  if (mode === "incremental") {
    for (const ex of groupExisting) {
      groupBusy.add(`${ex.weekday}:${ex.time_slot_id}`);
      if (ex.teacher_id)   teacherBusy.add(`${ex.teacher_id}:${ex.weekday}:${ex.time_slot_id}`);
      if (ex.classroom_id) roomBusy.add(`${ex.classroom_id}:${ex.weekday}:${ex.time_slot_id}`);
      const sn = slotById.get(ex.time_slot_id)?.slot_number;
      if (sn !== undefined) slotNumbersByDay.get(ex.weekday as Weekday)?.add(sn);
    }
  }

  const shiftCtx: ShiftContext = { slotNumbersByDay, daySlotNumbers, slotShift, preferredShift };

  // ── Build and sort units ──
  const allUnits   = prioritizeUnits(expandLoads(loads), classrooms);
  const totalUnits = allUnits.length;

  const placed:   PlacedLesson[]  = [];
  const dropped:  ConflictDetail[] = [];
  const failedPass1: AssignmentUnit[] = [];

  const commit = (lesson: PlacedLesson, unit: AssignmentUnit) => {
    commitPlacement(lesson, unit, groupBusy, teacherBusy, roomBusy, dayCount, subjectOnDay, teacherOnDay);
    slotNumbersByDay.get(lesson.weekday)?.add(lesson.slot_number);
  };

  // ── Pass 1: Greedy (strict) ──
  for (const unit of allUnits) {
    const candidates = findCandidates(
      unit, weekdays, slots, classrooms,
      groupBusy, teacherBusy, roomBusy,
      teacherOnDay, dayCount, subjectOnDay,
      totalUnits, true, rules, availability, shiftCtx,
    );

    if (candidates.length === 0) {
      failedPass1.push(unit);
      continue;
    }

    const best = candidates.reduce((a, b) => (a.score > b.score ? a : b));
    const lesson = makePlacedLesson(unit, best);
    placed.push(lesson);
    commit(lesson, unit);
  }

  // ── Pass 2: Relaxed (ignore teacher daily limit, ignore soft scoring) ──
  for (const unit of failedPass1) {
    const candidates = findCandidates(
      unit, weekdays, slots, classrooms,
      groupBusy, teacherBusy, roomBusy,
      teacherOnDay, dayCount, subjectOnDay,
      totalUnits, false, rules, availability, shiftCtx,
    );

    if (candidates.length === 0) {
      const reason = detectConflictReason(
        unit, classrooms, weekdays, slots,
        groupBusy, teacherBusy, roomBusy,
        teacherOnDay, totalUnits, availability,
      );
      dropped.push({
        unit_id:      unit.unit_id,
        subject_name: unit.subject_name,
        teacher_name: unit.teacher_name,
        kind:         unit.kind,
        reason,
        message_tg:   buildConflictMessage(unit.subject_name, unit.teacher_name, unit.kind, reason),
      });
      continue;
    }

    // In relaxed pass, prefer a candidate that keeps the day contiguous.
    const pick = candidates.reduce((a, b) => {
      const ga = countDayGaps([...(slotNumbersByDay.get(a.weekday) ?? []), a.slot.slot_number]);
      const gb = countDayGaps([...(slotNumbersByDay.get(b.weekday) ?? []), b.slot.slot_number]);
      if (ga !== gb) return ga < gb ? a : b;
      return a.slot.slot_number <= b.slot.slot_number ? a : b;
    });
    const lesson = makePlacedLesson(unit, pick);
    placed.push(lesson);
    commit(lesson, unit);
  }

  // ── Pass 3: Compaction — pull lessons earlier to close holes inside a day ──
  compactDays(placed, { slots, weekdays, classrooms, availability, groupBusy, teacherBusy, roomBusy, slotNumbersByDay, slotShift });

  // ── Summary + gap report ──
  const byKind = { lecture: 0, seminar: 0, lab: 0 };
  const byShift = { shift1: 0, shift2: 0 };
  for (const l of placed) {
    byKind[l.lesson_kind]++;
    const sh = slotShift?.[l.time_slot_id];
    if (sh) byShift[sh]++;
    else if (l.start_time < "13:00") byShift.shift1++;
    else byShift.shift2++;
  }

  const gap_report: DayGapDetail[] = weekdays.map((w) => {
    const occupied = [...(slotNumbersByDay.get(w) ?? [])].sort((a, b) => a - b);
    const gaps = countDayGaps(occupied);
    return {
      weekday: w,
      gaps,
      occupied_slots: occupied,
      reason: gaps > 0
        ? "Тиреша боқӣ монд: слоти холии байнӣ барои ин гурӯҳ бо сабаби бандии омӯзгор/синфхона ё дастрасии эъломшуда пур карда нашуд"
        : undefined,
    };
  });
  const gap_total = gap_report.reduce((a, d) => a + d.gaps, 0);

  return {
    lessons:          placed,
    conflicts:        dropped,
    conflict_messages: dropped.map((d) => d.message_tg),
    summary: {
      requested:    totalUnits,
      assigned:     placed.length,
      dropped:      dropped.length,
      coverage_pct: totalUnits > 0
        ? Math.round((placed.length / totalUnits) * 100)
        : 0,
      by_kind: byKind,
      required_hours:  totalUnits,
      scheduled_hours: placed.length,
      unscheduled:     Math.max(0, totalUnits - placed.length),
      gap_total,
      by_shift: byShift,
    },
    gap_report,
  };

}
