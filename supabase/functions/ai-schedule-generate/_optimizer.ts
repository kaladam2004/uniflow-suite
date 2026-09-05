// Local-search optimizer — Milestone 4.
//
// Not Google OR-Tools: Supabase Edge Functions run on Deno's V8 isolate with
// no FFI and no maintained WASM/JS build of OR-Tools exists, so literal
// CP-SAT cannot run here. This is a from-scratch constraint-optimization
// engine modeled on the same idea CP-SAT uses — decision variables (each
// lesson's weekday/slot/room), hard constraints as effectively-infinite-cost
// violations, and a weighted soft-constraint objective — implemented as
// simulated annealing in TypeScript. The optimizer is the sole source of
// truth for placements; any AI text generated about a run only narrates the
// structured move_log below, exactly like the existing ai_summary/ai_advice
// pattern in index.ts / ai-schedule-validate. It never chooses a placement.
import type {
  AvailabilityWindow, Classroom, PlacedLesson, SchedulingRules, Slot, Weekday,
} from "./_types.ts";
import { roomTypeMatch } from "./_scoring.ts";

export interface OptimizableLesson extends PlacedLesson {
  group_id: string;
}

export interface OptimizerContext {
  lessons: OptimizableLesson[];
  slots: Slot[];
  classrooms: Classroom[];
  weekdays: Weekday[];
  rules: SchedulingRules;
  availability: Record<string, AvailabilityWindow[]>;
  groupSize: Record<string, number>;
  seed: number;
  timeBudgetMs: number;
  maxIterations: number;
  /** Initial temperature = max(50, initialCost * initialTempFactor). Configurable
   *  via scheduling_rules.optimizer_initial_temp_factor instead of a hardcoded 0.05. */
  initialTempFactor: number;
  /** Geometric cooling rate per iteration. Configurable via
   *  scheduling_rules.optimizer_cooling_rate instead of a hardcoded 0.995. */
  coolingRate: number;
}

export interface MoveLogEntry {
  iteration: number;
  move_type: "move_slot" | "swap_slots" | "move_room" | "swap_rooms";
  lesson_labels: string[];
  cost_before: number;
  cost_after: number;
}

export interface OptimizerResult {
  lessons: OptimizableLesson[];
  initial_cost: number;
  final_cost: number;
  iterations_run: number;
  hard_violations_at_finish: number;
  move_log: MoveLogEntry[];
  seed: number;
}

const HARD_PENALTY = 1_000_000;

// mulberry32 — small, fast, seedable PRNG so a run is exactly reproducible
// from (baseline lessons + seed + rules), unlike Math.random().
function mulberry32(seed: number) {
  let s = seed >>> 0;
  return function (): number {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fitsAvailability(teacherId: string, weekday: string, slot: Slot, availability: Record<string, AvailabilityWindow[]>): boolean {
  const windows = availability[`${teacherId}:${weekday}`];
  if (!windows || windows.length === 0) return true;
  return windows.some((w) => slot.start_time >= w.start_time && slot.end_time <= w.end_time);
}

// ── Hard + soft cost of a full candidate placement ──────────────────────
function computeCost(lessons: OptimizableLesson[], ctx: OptimizerContext): { total: number; hard: number } {
  let hard = 0;
  let soft = 0;
  const slotById = new Map(ctx.slots.map((s) => [s.id, s]));
  const classroomById = new Map(ctx.classrooms.map((c) => [c.id, c]));

  // Pairwise double-booking checks (teacher/room/group sharing weekday+slot).
  const byKey = new Map<string, OptimizableLesson[]>();
  for (const l of lessons) {
    const key = `${l.weekday}:${l.time_slot_id}`;
    (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(l);
  }
  for (const group of byKey.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i], b = group[j];
        if (a.teacher_id === b.teacher_id) hard += HARD_PENALTY;
        if (a.classroom_id && a.classroom_id === b.classroom_id) hard += HARD_PENALTY;
        if (a.group_id === b.group_id) hard += HARD_PENALTY;
      }
    }
  }

  // Per-lesson hard checks: availability, room type, room capacity.
  for (const l of lessons) {
    const slot = slotById.get(l.time_slot_id);
    if (slot && !fitsAvailability(l.teacher_id, l.weekday, slot, ctx.availability)) hard += HARD_PENALTY;
    const room = classroomById.get(l.classroom_id);
    if (room) {
      if (!roomTypeMatch(room.type, l.lesson_kind)) hard += HARD_PENALTY;
      const size = ctx.groupSize[l.group_id] ?? 0;
      if (size > room.capacity) hard += HARD_PENALTY;
    }
  }

  // Soft: per-group day balance + subject spread + gaps; per-teacher daily overload; morning preference.
  const byGroupDay = new Map<string, OptimizableLesson[]>();
  const byTeacherDay = new Map<string, number>();
  const dayCountByGroup = new Map<string, Map<Weekday, number>>();
  for (const l of lessons) {
    const gdKey = `${l.group_id}:${l.weekday}`;
    (byGroupDay.get(gdKey) ?? byGroupDay.set(gdKey, []).get(gdKey)!).push(l);
    const tdKey = `${l.teacher_id}:${l.weekday}`;
    byTeacherDay.set(tdKey, (byTeacherDay.get(tdKey) ?? 0) + 1);
    if (!dayCountByGroup.has(l.group_id)) dayCountByGroup.set(l.group_id, new Map());
    const m = dayCountByGroup.get(l.group_id)!;
    m.set(l.weekday, (m.get(l.weekday) ?? 0) + 1);

    soft += ctx.rules.morning_preference_weight * (slotById.get(l.time_slot_id)?.slot_number ?? 0);
  }

  for (const [tdKey, count] of byTeacherDay) {
    void tdKey;
    if (count > ctx.rules.max_teacher_daily) soft += ctx.rules.teacher_overload_penalty * (count - ctx.rules.max_teacher_daily);
  }

  for (const [, dayMap] of dayCountByGroup) {
    const counts = ctx.weekdays.map((w) => dayMap.get(w) ?? 0);
    const mean = counts.reduce((a, b) => a + b, 0) / (counts.length || 1);
    const variance = counts.reduce((a, c) => a + (c - mean) ** 2, 0) / (counts.length || 1);
    soft += ctx.rules.day_balance_weight * variance;
  }

  for (const [, dayLessons] of byGroupDay) {
    const bySubject = new Map<string, number>();
    for (const l of dayLessons) bySubject.set(l.subject_id, (bySubject.get(l.subject_id) ?? 0) + 1);
    for (const c of bySubject.values()) if (c > 1) soft += ctx.rules.subject_spread_penalty * (c - 1);

    const slotNumbers = dayLessons.map((l) => slotById.get(l.time_slot_id)?.slot_number ?? 0).sort((a, b) => a - b);
    if (slotNumbers.length > 1) {
      const span = slotNumbers[slotNumbers.length - 1] - slotNumbers[0] + 1;
      const gaps = Math.max(0, span - slotNumbers.length);
      soft += ctx.rules.gap_penalty_weight * gaps;
    }
  }

  return { total: hard + soft, hard };
}

function label(l: OptimizableLesson): string {
  return `${l.subject_name ?? l.subject_id} (${l.group_id.slice(0, 8)})`;
}

// ── Moves — deliberately naive/random; the cost function alone decides
//    whether a move is good, not the move generator. Keeps each move O(1)
//    and the search honest (no hidden heuristics smuggled into "which move
//    is legal"). ──────────────────────────────────────────────────────────
type MoveType = MoveLogEntry["move_type"];

function applyMove(
  lessons: OptimizableLesson[], type: MoveType, rng: () => number, ctx: OptimizerContext,
): { labels: string[] } | null {
  if (lessons.length === 0) return null;
  const i = Math.floor(rng() * lessons.length);

  if (type === "move_slot") {
    const weekday = ctx.weekdays[Math.floor(rng() * ctx.weekdays.length)];
    const slot = ctx.slots[Math.floor(rng() * ctx.slots.length)];
    if (!slot) return null;
    lessons[i] = { ...lessons[i], weekday, time_slot_id: slot.id, slot_number: slot.slot_number, start_time: slot.start_time.slice(0, 5), end_time: slot.end_time.slice(0, 5) };
    return { labels: [label(lessons[i])] };
  }

  if (type === "swap_slots") {
    if (lessons.length < 2) return null;
    let j = Math.floor(rng() * lessons.length);
    while (j === i) j = Math.floor(rng() * lessons.length);
    const a = lessons[i], b = lessons[j];
    lessons[i] = { ...a, weekday: b.weekday, time_slot_id: b.time_slot_id, slot_number: b.slot_number, start_time: b.start_time, end_time: b.end_time };
    lessons[j] = { ...b, weekday: a.weekday, time_slot_id: a.time_slot_id, slot_number: a.slot_number, start_time: a.start_time, end_time: a.end_time };
    return { labels: [label(lessons[i]), label(lessons[j])] };
  }

  if (type === "move_room") {
    const room = ctx.classrooms[Math.floor(rng() * ctx.classrooms.length)];
    if (!room) return null;
    lessons[i] = { ...lessons[i], classroom_id: room.id, classroom_label: room.label };
    return { labels: [label(lessons[i])] };
  }

  // swap_rooms
  if (lessons.length < 2) return null;
  let j = Math.floor(rng() * lessons.length);
  while (j === i) j = Math.floor(rng() * lessons.length);
  const a = lessons[i], b = lessons[j];
  lessons[i] = { ...a, classroom_id: b.classroom_id, classroom_label: b.classroom_label };
  lessons[j] = { ...b, classroom_id: a.classroom_id, classroom_label: a.classroom_label };
  return { labels: [label(lessons[i]), label(lessons[j])] };
}

const MOVE_TYPES: MoveType[] = ["move_slot", "swap_slots", "move_room", "swap_rooms"];

export function runOptimizer(ctx: OptimizerContext): OptimizerResult {
  const rng = mulberry32(ctx.seed);
  const deadline = Date.now() + ctx.timeBudgetMs;

  let current = ctx.lessons.map((l) => ({ ...l }));
  let currentCost = computeCost(current, ctx);
  let best = current.map((l) => ({ ...l }));
  let bestCost = currentCost;

  const moveLog: MoveLogEntry[] = [];
  const T0 = Math.max(50, currentCost.total * ctx.initialTempFactor);
  const coolingRate = ctx.coolingRate;

  let iterations = 0;
  for (; iterations < ctx.maxIterations; iterations++) {
    if (iterations % 50 === 0 && Date.now() > deadline) break;

    const candidate = current.map((l) => ({ ...l }));
    const moveType = MOVE_TYPES[Math.floor(rng() * MOVE_TYPES.length)];
    const applied = applyMove(candidate, moveType, rng, ctx);
    if (!applied) continue;

    const candidateCost = computeCost(candidate, ctx);
    const delta = candidateCost.total - currentCost.total;
    const temperature = T0 * Math.pow(coolingRate, iterations);
    const accept = delta <= 0 || rng() < Math.exp(-delta / Math.max(temperature, 1e-6));

    if (accept) {
      current = candidate;
      currentCost = candidateCost;
      if (candidateCost.total < bestCost.total) {
        best = candidate.map((l) => ({ ...l }));
        moveLog.push({
          iteration: iterations, move_type: moveType, lesson_labels: applied.labels,
          cost_before: bestCost.total, cost_after: candidateCost.total,
        });
        bestCost = candidateCost;
      }
    }
  }

  return {
    lessons: best,
    initial_cost: computeCost(ctx.lessons, ctx).total,
    final_cost: bestCost.total,
    iterations_run: iterations,
    hard_violations_at_finish: Math.round(bestCost.hard / HARD_PENALTY),
    move_log: moveLog,
    seed: ctx.seed,
  };
}
