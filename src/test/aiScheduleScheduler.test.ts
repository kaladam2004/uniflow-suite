import { describe, it, expect } from "vitest";
import { runSmartScheduler } from "../../supabase/functions/ai-schedule-generate/_scheduler.ts";
import type {
  Classroom, SchedulerInput, SchedulingRules, Slot, TeacherLoad, Weekday,
} from "../../supabase/functions/ai-schedule-generate/_types.ts";

const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat"];

function slots(n: number): Slot[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `slot-${i + 1}`,
    slot_number: i + 1,
    start_time: `${String(8 + i).padStart(2, "0")}:00:00`,
    end_time: `${String(9 + i).padStart(2, "0")}:30:00`,
  }));
}

function rules(overrides: Partial<SchedulingRules> = {}): SchedulingRules {
  return {
    max_teacher_daily: 3, max_group_daily: 4, shift1_slot_ids: [], shift2_slot_ids: [],
    day_balance_weight: 10, subject_spread_penalty: 20, teacher_overload_penalty: 15,
    morning_preference_weight: 2, gap_penalty_weight: 5, exact_room_match_bonus: 15,
    ...overrides,
  };
}

const rooms: Classroom[] = [
  { id: "lec1", label: "Lecture-1", type: "lecture", capacity: 60 },
  { id: "lec2", label: "Lecture-2", type: "lecture", capacity: 60 },
  { id: "lab1", label: "Lab-1", type: "laboratory", capacity: 25 },
];

function baseInput(overrides: Partial<SchedulerInput> = {}): SchedulerInput {
  return {
    loads: [], slots: slots(6), classrooms: rooms, weekdays: WEEKDAYS,
    existing: [], groupExisting: [], mode: "overwrite", rules: rules(), availability: {},
    ...overrides,
  };
}

function load(overrides: Partial<TeacherLoad> = {}): TeacherLoad {
  return {
    load_id: "load-1", teacher_id: "t1", subject_id: "s1", subject_name: "Math",
    subject_code: "MTH", teacher_name: "Ahmadov", lecture_hours: 1, seminar_hours: 0, lab_hours: 0,
    hours_per_week: 1, ...overrides,
  };
}

describe("runSmartScheduler — basic placement", () => {
  it("places every requested unit when there's ample room/time", () => {
    const out = runSmartScheduler(baseInput({ loads: [load({ lecture_hours: 3 })] }));
    expect(out.summary.requested).toBe(3);
    expect(out.summary.assigned).toBe(3);
    expect(out.summary.dropped).toBe(0);
    expect(out.lessons).toHaveLength(3);
  });

  it("never double-books the group in the same weekday+slot", () => {
    const out = runSmartScheduler(baseInput({ loads: [load({ lecture_hours: 8 })] }));
    const seen = new Set<string>();
    for (const l of out.lessons) {
      const key = `${l.weekday}:${l.time_slot_id}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("never double-books the same teacher in the same weekday+slot across two units", () => {
    const out = runSmartScheduler(baseInput({
      loads: [
        load({ load_id: "l1", teacher_id: "t1", subject_id: "s1", lecture_hours: 4 }),
        load({ load_id: "l2", teacher_id: "t1", subject_id: "s2", subject_name: "Physics", lecture_hours: 4 }),
      ],
    }));
    const teacherSeen = new Set<string>();
    for (const l of out.lessons) {
      const key = `${l.teacher_id}:${l.weekday}:${l.time_slot_id}`;
      expect(teacherSeen.has(key)).toBe(false);
      teacherSeen.add(key);
    }
  });
});

describe("runSmartScheduler — hard constraints", () => {
  it("enforces max_group_daily in the strict pass (a group is not overloaded on one day when spreading is possible)", () => {
    // 6 lecture units, max_group_daily=2, 6 weekdays available → strict pass
    // should spread them evenly (<=2/day) rather than stacking all 6 on Monday.
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 6 })],
      rules: rules({ max_group_daily: 2, max_teacher_daily: 6 }),
    }));
    const perDay = new Map<string, number>();
    for (const l of out.lessons) perDay.set(l.weekday, (perDay.get(l.weekday) ?? 0) + 1);
    for (const count of perDay.values()) expect(count).toBeLessThanOrEqual(2);
  });

  it("drops a unit with a clear conflict reason when no matching room type exists at all", () => {
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 1, lab_hours: 1 })],
      classrooms: [{ id: "lec1", label: "Lecture-1", type: "lecture", capacity: 60 }], // no lab room
    }));
    const labConflict = out.conflicts.find((c) => c.kind === "lab");
    expect(labConflict?.reason.type).toBe("no_valid_classroom");
  });

  it("treats a declared teacher availability window as a hard constraint", () => {
    // Availability is opt-in PER WEEKDAY (a weekday with no declared window is
    // unconstrained) — so to actually constrain placement, every weekday must
    // restrict the teacher to slot-1 only. Every placed lesson must then land
    // in slot-1, never slot-2/3/4, even though rooms/group are free elsewhere.
    const restrictAllDaysToSlot1 = Object.fromEntries(
      WEEKDAYS.map((w) => [`t1:${w}`, [{ start_time: "08:00:00", end_time: "09:30:00" }]]),
    );
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 3 })],
      availability: restrictAllDaysToSlot1,
    }));
    expect(out.lessons).toHaveLength(3);
    for (const l of out.lessons) expect(l.time_slot_id).toBe("slot-1");
  });

  it("reports availability_exhausted when a teacher's declared windows leave no free slot at all", () => {
    // Every weekday restricts the teacher to slot-1 only, and slot-1 is
    // already occupied by this same teacher on every weekday (pre-existing
    // lessons) — so no availability-compliant free slot exists anywhere,
    // even though plenty of OTHER (non-compliant) slots are free.
    const restrictAllDaysToSlot1 = Object.fromEntries(
      WEEKDAYS.map((w) => [`t1:${w}`, [{ start_time: "08:00:00", end_time: "09:30:00" }]]),
    );
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 1 })],
      availability: restrictAllDaysToSlot1,
      existing: WEEKDAYS.map((w) => ({ teacher_id: "t1", classroom_id: null, weekday: w, time_slot_id: "slot-1" })),
    }));
    expect(out.lessons).toHaveLength(0);
    expect(out.conflicts[0]?.reason.type).toBe("availability_exhausted");
  });
});

describe("runSmartScheduler — incremental mode", () => {
  it("treats this group's own existing lessons as occupied, not overwritable", () => {
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 1 })],
      mode: "incremental",
      groupExisting: [{ teacher_id: "t2", classroom_id: "lec2", weekday: "mon", time_slot_id: "slot-1" }],
    }));
    // The new lesson must not land on mon:slot-1, which is already occupied.
    expect(out.lessons.some((l) => l.weekday === "mon" && l.time_slot_id === "slot-1")).toBe(false);
  });

  it("in overwrite mode, this group's prior lessons are NOT treated as busy (they're being replaced)", () => {
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 1 })],
      mode: "overwrite",
      groupExisting: [{ teacher_id: "t2", classroom_id: "lec2", weekday: "mon", time_slot_id: "slot-1" }],
    }));
    // Free to land on mon:slot-1 since overwrite mode discards old group lessons.
    expect(out.lessons).toHaveLength(1);
  });
});

describe("runSmartScheduler — compaction & two shifts", () => {
  it("leaves no gap inside a group's day when slots are free", () => {
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 6 })],
      weekdays: ["mon", "tue"],
      rules: rules({ max_teacher_daily: 6, max_group_daily: 6 }),
    }));
    expect(out.summary.assigned).toBe(6);
    expect(out.summary.gap_total).toBe(0);
    for (const day of out.gap_report) expect(day.gaps).toBe(0);
  });

  it("reports coverage accounting used by the pre-publish gate", () => {
    const out = runSmartScheduler(baseInput({ loads: [load({ lecture_hours: 4 })] }));
    expect(out.summary.required_hours).toBe(4);
    expect(out.summary.scheduled_hours).toBe(out.summary.assigned);
    expect(out.summary.unscheduled).toBe(out.summary.required_hours - out.summary.scheduled_hours);
  });

  it("keeps a group inside its preferred shift when both shifts are open", () => {
    const all = slots(6);
    const slotShift: Record<string, "shift1" | "shift2"> = {};
    all.forEach((s, i) => { slotShift[s.id] = i < 3 ? "shift1" : "shift2"; });
    const out = runSmartScheduler(baseInput({
      loads: [load({ lecture_hours: 3 })],
      slots: all, slotShift, preferredShift: "shift2",
      weekdays: ["mon", "tue", "wed"],
    }));
    expect(out.summary.assigned).toBe(3);
    expect(out.summary.by_shift.shift2).toBe(3);
    expect(out.summary.by_shift.shift1).toBe(0);
  });
});
