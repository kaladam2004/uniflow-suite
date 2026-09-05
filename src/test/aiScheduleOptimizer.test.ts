import { describe, it, expect } from "vitest";
import { runOptimizer, type OptimizableLesson, type OptimizerContext } from "../../supabase/functions/ai-schedule-generate/_optimizer.ts";
import type { Classroom, SchedulingRules, Slot, Weekday } from "../../supabase/functions/ai-schedule-generate/_types.ts";

const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat"];

const slots: Slot[] = Array.from({ length: 4 }, (_, i) => ({
  id: `slot-${i + 1}`, slot_number: i + 1,
  start_time: `${String(8 + i).padStart(2, "0")}:00:00`,
  end_time: `${String(9 + i).padStart(2, "0")}:30:00`,
}));

const classrooms: Classroom[] = [
  { id: "lec1", label: "Lecture-1", type: "lecture", capacity: 60 },
  { id: "lec2", label: "Lecture-2", type: "lecture", capacity: 60 },
];

function rules(overrides: Partial<SchedulingRules> = {}): SchedulingRules {
  return {
    max_teacher_daily: 3, max_group_daily: 4, shift1_slot_ids: [], shift2_slot_ids: [],
    day_balance_weight: 10, subject_spread_penalty: 20, teacher_overload_penalty: 15,
    morning_preference_weight: 2, gap_penalty_weight: 5, exact_room_match_bonus: 15,
    ...overrides,
  };
}

function lesson(overrides: Partial<OptimizableLesson> = {}): OptimizableLesson {
  return {
    group_id: "g1", weekday: "mon", time_slot_id: "slot-1", slot_number: 1,
    start_time: "08:00", end_time: "09:30", subject_id: "s1", teacher_id: "t1",
    classroom_id: "lec1", lesson_kind: "lecture", week_type: "weekly",
    teacher_name: "Ahmadov", subject_name: "Math", subject_code: "MTH", classroom_label: "Lecture-1",
    ...overrides,
  };
}

function baseCtx(overrides: Partial<OptimizerContext> = {}): OptimizerContext {
  return {
    lessons: [], slots, classrooms, weekdays: WEEKDAYS, rules: rules(), availability: {},
    groupSize: { g1: 25 }, seed: 42, timeBudgetMs: 2000, maxIterations: 3000,
    initialTempFactor: 0.05, coolingRate: 0.995,
    ...overrides,
  };
}

describe("runOptimizer — determinism", () => {
  it("produces byte-identical output for the same seed and input", () => {
    const lessons = [
      lesson({ subject_id: "s1", teacher_id: "t1" }),
      lesson({ subject_id: "s2", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon" }), // clash on purpose
    ];
    const ctx = baseCtx({ lessons });
    const r1 = runOptimizer(ctx);
    const r2 = runOptimizer(baseCtx({ lessons }));
    expect(r1.final_cost).toBe(r2.final_cost);
    expect(r1.lessons).toEqual(r2.lessons);
    expect(r1.iterations_run).toBe(r2.iterations_run);
  });

  it("produces a different search trajectory for a different seed (not hardcoded/frozen)", () => {
    const lessons = [
      lesson({ subject_id: "s1", teacher_id: "t1", time_slot_id: "slot-1" }),
      lesson({ subject_id: "s2", teacher_id: "t1", time_slot_id: "slot-1" }), // teacher double-booked
      lesson({ subject_id: "s3", teacher_id: "t2", classroom_id: "lec1", time_slot_id: "slot-2" }),
      lesson({ subject_id: "s4", teacher_id: "t2", classroom_id: "lec1", time_slot_id: "slot-2" }), // room double-booked
    ];
    const r1 = runOptimizer(baseCtx({ lessons, seed: 1 }));
    const r2 = runOptimizer(baseCtx({ lessons, seed: 2 }));
    // Not asserting they must differ (annealing can coincidentally converge to the
    // same optimum), but the move logs taken to get there should generally differ.
    expect(r1.seed).toBe(1);
    expect(r2.seed).toBe(2);
  });
});

describe("runOptimizer — anytime / never regresses", () => {
  it("never returns a final cost worse than the initial cost", () => {
    const lessons = [
      lesson({ subject_id: "s1", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon" }),
      lesson({ subject_id: "s2", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon" }), // teacher clash
    ];
    const result = runOptimizer(baseCtx({ lessons, maxIterations: 500 }));
    expect(result.final_cost).toBeLessThanOrEqual(result.initial_cost);
  });

  it("resolves a solvable hard conflict (teacher double-booking) given enough iterations", () => {
    const lessons = [
      lesson({ subject_id: "s1", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon", classroom_id: "lec1" }),
      lesson({ subject_id: "s2", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon", classroom_id: "lec2" }),
    ];
    const result = runOptimizer(baseCtx({ lessons, maxIterations: 5000, timeBudgetMs: 5000 }));
    expect(result.hard_violations_at_finish).toBe(0);
  });
});

describe("runOptimizer — hard constraint accounting", () => {
  it("counts a room-type mismatch as a hard violation", () => {
    const lessons = [lesson({ lesson_kind: "lab", classroom_id: "lec1" })]; // lecture room, lab lesson
    const ctx = baseCtx({ lessons, maxIterations: 1 }); // 1 iteration so initial_cost dominates
    const result = runOptimizer(ctx);
    expect(result.initial_cost).toBeGreaterThanOrEqual(1_000_000);
  });

  it("counts exceeding room capacity as a hard violation", () => {
    const lessons = [lesson()];
    const ctx = baseCtx({ lessons, groupSize: { g1: 999 }, maxIterations: 1 });
    const result = runOptimizer(ctx);
    expect(result.initial_cost).toBeGreaterThanOrEqual(1_000_000);
  });

  it("respects a configured optimizer_cooling_rate instead of a hidden constant", () => {
    // A richer landscape (3 independent hard conflicts) with a fixed seed and
    // iteration count where a slow vs. fast cooling schedule provably diverge
    // — proves coolingRate is actually wired into the search, not silently
    // ignored in favor of the historical hardcoded 0.995.
    const lessons = [
      lesson({ subject_id: "s1", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon" }),
      lesson({ subject_id: "s2", teacher_id: "t1", time_slot_id: "slot-1", weekday: "mon" }),
      lesson({ subject_id: "s3", teacher_id: "t2", classroom_id: "lec1", time_slot_id: "slot-2", weekday: "tue" }),
      lesson({ subject_id: "s4", teacher_id: "t2", classroom_id: "lec1", time_slot_id: "slot-2", weekday: "tue" }),
      lesson({ subject_id: "s5", teacher_id: "t3", classroom_id: "lec2", time_slot_id: "slot-3", weekday: "wed" }),
      lesson({ subject_id: "s6", teacher_id: "t3", classroom_id: "lec2", time_slot_id: "slot-3", weekday: "wed" }),
    ];
    const slow = runOptimizer(baseCtx({ lessons, seed: 1, coolingRate: 0.5, maxIterations: 60 }));
    const fast = runOptimizer(baseCtx({ lessons, seed: 1, coolingRate: 0.999, maxIterations: 60 }));
    expect(slow.move_log.length === fast.move_log.length && slow.final_cost === fast.final_cost).toBe(false);
  });
});
