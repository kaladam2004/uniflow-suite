// Smart Scheduler — shared types
// Used by _scheduler.ts, _scoring.ts, and index.ts

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export type LessonKind = "lecture" | "seminar" | "lab";
export type ClassroomType =
  | "lecture"
  | "seminar"
  | "laboratory"
  | "computer"
  | "sport"
  | "other";

export interface Slot {
  id: string;
  slot_number: number;
  start_time: string; // "08:00:00"
  end_time: string;   // "09:30:00"
}

export interface Classroom {
  id: string;
  label: string;       // "A-101"
  type: ClassroomType;
  capacity: number;
}

export interface TeacherLoad {
  load_id: string;
  teacher_id: string;
  subject_id: string;
  subject_name: string | null;
  subject_code: string | null;
  teacher_name: string | null;
  lecture_hours: number;
  seminar_hours: number;
  lab_hours: number;
  hours_per_week: number;
}

// One schedulable lesson unit (1 lecture session, 1 lab session, etc.)
export interface AssignmentUnit {
  unit_id: string;          // "${load_id}:${kind}:${index}"
  load_id: string;
  teacher_id: string;
  subject_id: string;
  subject_name: string | null;
  subject_code: string | null;
  teacher_name: string | null;
  kind: LessonKind;
  priority: number;         // Higher = schedule first (most constrained)
}

// Existing lesson from DB (other groups or this group in incremental mode)
export interface ExistingLesson {
  teacher_id: string;
  classroom_id: string | null;
  weekday: string;
  time_slot_id: string;
}

// A successfully placed lesson (ready for DB insert)
export interface PlacedLesson {
  weekday: Weekday;
  time_slot_id: string;
  slot_number: number;
  start_time: string;       // "08:00"
  end_time: string;         // "09:30"
  subject_id: string;
  teacher_id: string;
  classroom_id: string;
  lesson_kind: LessonKind;
  week_type: "weekly";
  teacher_name: string | null;
  subject_name: string | null;
  subject_code: string | null;
  classroom_label: string;
}

export type ConflictReason =
  | { type: "no_valid_classroom"; kind: LessonKind; available_rooms: number }
  | { type: "teacher_fully_booked"; tried: number }
  | { type: "no_slots_remaining"; capacity: number; needed: number }
  | { type: "group_fully_booked" }
  | { type: "all_rooms_taken" }
  | { type: "availability_exhausted" };

export interface ConflictDetail {
  unit_id: string;
  subject_name: string | null;
  teacher_name: string | null;
  kind: LessonKind;
  reason: ConflictReason;
  message_tg: string;
}

export interface SchedulingRules {
  max_teacher_daily: number;
  max_group_daily: number;
  shift1_slot_ids: string[];
  shift2_slot_ids: string[];
  day_balance_weight: number;
  subject_spread_penalty: number;
  teacher_overload_penalty: number;
  morning_preference_weight: number;
  gap_penalty_weight: number;
  exact_room_match_bonus: number;
  /** Weight of the "no holes inside a group's day" term. Falls back to
   *  gap_penalty_weight when not configured. */
  compactness_weight?: number;
  /** Penalty for placing a group's lesson outside its assigned shift. */
  shift_mismatch_penalty?: number;
}

export type ShiftKey = "shift1" | "shift2";
export type ShiftMode = ShiftKey | "both";


/** Optimizer-only hyperparameters (Milestone 4) — layered on top of
 *  SchedulingRules since only ai-schedule-optimize needs them. */
export interface OptimizerHyperparams {
  optimizer_time_budget_ms: number;
  optimizer_max_iterations: number;
  optimizer_initial_temp_factor: number;
  optimizer_cooling_rate: number;
}

export interface AvailabilityWindow { start_time: string; end_time: string }

export interface SchedulerInput {
  loads: TeacherLoad[];
  slots: Slot[];
  classrooms: Classroom[];
  weekdays: Weekday[];
  existing: ExistingLesson[];        // Other groups: teacher/room busy
  groupExisting: ExistingLesson[];   // This group's existing lessons (incremental)
  mode: "overwrite" | "incremental";
  rules: SchedulingRules;
  /** key = `${teacher_id}:${weekday}` — a teacher with no entry for a weekday is
   *  treated as unconstrained that day (declaring availability is opt-in). */
  availability: Record<string, AvailabilityWindow[]>;
  /** slot_id → shift, when the institution runs a two-shift day. */
  slotShift?: Record<string, ShiftKey>;
  /** Shift this group belongs to; lessons are kept inside it unless that would
   *  make the unit unplaceable. */
  preferredShift?: ShiftKey | null;
}

export interface DayGapDetail {
  weekday: Weekday;
  gaps: number;
  occupied_slots: number[];
  /** Filled only when a gap survived compaction — the mathematical reason. */
  reason?: string;
}

export interface SchedulerOutput {
  lessons: PlacedLesson[];
  conflicts: ConflictDetail[];
  conflict_messages: string[];
  summary: {
    requested: number;
    assigned: number;
    dropped: number;
    coverage_pct: number;
    by_kind: { lecture: number; seminar: number; lab: number };
    /** Coverage accounting used by the pre-publish gate. */
    required_hours: number;
    scheduled_hours: number;
    unscheduled: number;
    /** Total holes left inside the group's days after compaction. */
    gap_total: number;
    by_shift: { shift1: number; shift2: number };
  };
  gap_report: DayGapDetail[];
}

