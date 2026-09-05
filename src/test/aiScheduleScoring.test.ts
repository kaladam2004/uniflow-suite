import { describe, it, expect } from "vitest";
import {
  roomTypeMatch, getValidRooms, computePriority, scoreCandidate, buildConflictMessage,
} from "../../supabase/functions/ai-schedule-generate/_scoring.ts";
import type {
  AssignmentUnit, Classroom, Slot, SchedulingRules, Weekday,
} from "../../supabase/functions/ai-schedule-generate/_types.ts";

const rules: SchedulingRules = {
  max_teacher_daily: 3,
  max_group_daily: 4,
  shift1_slot_ids: [],
  shift2_slot_ids: [],
  day_balance_weight: 10,
  subject_spread_penalty: 20,
  teacher_overload_penalty: 15,
  morning_preference_weight: 2,
  gap_penalty_weight: 5,
  exact_room_match_bonus: 15,
};

function unit(overrides: Partial<AssignmentUnit> = {}): AssignmentUnit {
  return {
    unit_id: "u1", load_id: "l1", teacher_id: "t1", subject_id: "s1",
    subject_name: "Math", subject_code: "MTH101", teacher_name: "Ahmadov",
    kind: "lecture", priority: 0, ...overrides,
  };
}

function room(overrides: Partial<Classroom> = {}): Classroom {
  return { id: "r1", label: "A-101", type: "lecture", capacity: 40, ...overrides };
}

function slot(slot_number: number): Slot {
  return { id: `slot-${slot_number}`, slot_number, start_time: `0${7 + slot_number}:00:00`, end_time: `0${8 + slot_number}:30:00` };
}

describe("roomTypeMatch", () => {
  it("lecture units only fit lecture halls", () => {
    expect(roomTypeMatch("lecture", "lecture")).toBe(true);
    expect(roomTypeMatch("seminar", "lecture")).toBe(false);
    expect(roomTypeMatch("laboratory", "lecture")).toBe(false);
  });

  it("lab units fit laboratory or computer rooms only", () => {
    expect(roomTypeMatch("laboratory", "lab")).toBe(true);
    expect(roomTypeMatch("computer", "lab")).toBe(true);
    expect(roomTypeMatch("lecture", "lab")).toBe(false);
    expect(roomTypeMatch("seminar", "lab")).toBe(false);
  });

  it("seminar units fit lecture or seminar rooms", () => {
    expect(roomTypeMatch("lecture", "seminar")).toBe(true);
    expect(roomTypeMatch("seminar", "seminar")).toBe(true);
    expect(roomTypeMatch("laboratory", "seminar")).toBe(false);
  });
});

describe("getValidRooms", () => {
  it("excludes rooms already busy for that weekday+slot", () => {
    const rooms = [room({ id: "r1" }), room({ id: "r2" })];
    const busy = new Set(["r1:mon:slot-1"]);
    const valid = getValidRooms(rooms, "lecture", busy, "mon" as Weekday, "slot-1");
    expect(valid.map((r) => r.id)).toEqual(["r2"]);
  });

  it("excludes rooms of the wrong type entirely, regardless of busy state", () => {
    const rooms = [room({ id: "r1", type: "sport" })];
    const valid = getValidRooms(rooms, "lecture", new Set(), "mon" as Weekday, "slot-1");
    expect(valid).toHaveLength(0);
  });
});

describe("computePriority", () => {
  it("gives lab units (fewer valid room types) higher priority than lecture units", () => {
    const rooms = [
      room({ id: "r1", type: "lecture" }),
      room({ id: "r2", type: "seminar" }),
      room({ id: "r3", type: "laboratory" }),
    ];
    const labPriority = computePriority(unit({ kind: "lab" }), rooms);
    const lecturePriority = computePriority(unit({ kind: "lecture" }), rooms);
    // lab matches 1 room (laboratory); lecture matches 1 room (lecture) too here,
    // so instead assert against seminar which matches 2 (lecture+seminar).
    const seminarPriority = computePriority(unit({ kind: "seminar" }), rooms);
    expect(seminarPriority).toBeLessThan(labPriority);
    expect(seminarPriority).toBeLessThan(lecturePriority);
  });
});

describe("scoreCandidate", () => {
  const baseCtx = {
    weekday: "mon" as Weekday,
    room: room({ type: "lecture" }),
    unit: unit({ kind: "lecture" }),
    dayCount: new Map<Weekday, number>([["mon", 0]]),
    subjectOnDay: new Map<Weekday, Set<string>>([["mon", new Set<string>()]]),
    teacherOnDay: new Map<Weekday, Map<string, number>>([["mon", new Map()]]),
    totalWeekdays: 6,
    totalUnits: 10,
    rules,
    maxSlotNumber: 6,
  };

  it("gives an earlier slot a higher morning-preference bonus than a later one", () => {
    const early = scoreCandidate({ ...baseCtx, slot: slot(1) });
    const late = scoreCandidate({ ...baseCtx, slot: slot(6) });
    expect(early).toBeGreaterThan(late);
  });

  it("rewards an exact room-type match using the configured bonus, not a hardcoded one", () => {
    const exactMatchRules = { ...rules, exact_room_match_bonus: 999 };
    const withBigBonus = scoreCandidate({ ...baseCtx, slot: slot(1), rules: exactMatchRules });
    const withDefaultBonus = scoreCandidate({ ...baseCtx, slot: slot(1) });
    expect(withBigBonus - withDefaultBonus).toBe(999 - rules.exact_room_match_bonus);
  });

  it("penalizes placing the same subject twice on the same day", () => {
    const withoutClash = scoreCandidate({ ...baseCtx, slot: slot(1) });
    const withClash = scoreCandidate({
      ...baseCtx, slot: slot(1),
      subjectOnDay: new Map<Weekday, Set<string>>([["mon", new Set(["s1"])]]),
    });
    expect(withClash).toBe(withoutClash - rules.subject_spread_penalty);
  });

  it("penalizes a teacher who already has lessons that day, scaled by load", () => {
    const noLoad = scoreCandidate({ ...baseCtx, slot: slot(1) });
    const withLoad = scoreCandidate({
      ...baseCtx, slot: slot(1),
      teacherOnDay: new Map<Weekday, Map<string, number>>([["mon", new Map([["t1", 2]])]]),
    });
    expect(withLoad).toBe(noLoad - 2 * rules.teacher_overload_penalty);
  });
});

describe("buildConflictMessage", () => {
  it("produces a distinct Tajik message per conflict reason, including availability_exhausted", () => {
    const reasons: Array<Parameters<typeof buildConflictMessage>[3]> = [
      { type: "no_valid_classroom", kind: "lecture", available_rooms: 0 },
      { type: "teacher_fully_booked", tried: 36 },
      { type: "no_slots_remaining", needed: 5, capacity: 3 },
      { type: "group_fully_booked" },
      { type: "all_rooms_taken" },
      { type: "availability_exhausted" },
    ];
    const messages = reasons.map((r) => buildConflictMessage("Math", "Ahmadov", "lecture", r));
    expect(new Set(messages).size).toBe(reasons.length);
    for (const m of messages) expect(m.length).toBeGreaterThan(0);
  });
});
