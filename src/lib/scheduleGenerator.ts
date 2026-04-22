/**
 * Schedule Generator Logic
 * Handles time-slot calculation, schedule generation, and conflict detection
 * Rules:
 * - Each lesson is 50 minutes + 10 minutes break = 60 minutes per slot
 * - Shift 1: 08:00–13:00/14:00 (slots 1-3)
 * - Shift 2: 13:00–18:00/19:00 (slots 4-7)
 * - One group cannot be in two shifts simultaneously
 */

export interface TimeSlot {
  id: string;
  slot_number: number;
  start_time: string; // HH:MM:SS format
  end_time: string;   // HH:MM:SS format
}

export interface Subject {
  id: string;
  code: string;
  name_tg: string;
  name_ru: string;
}

export interface Teacher {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
}

export interface Classroom {
  id: string;
  building: string;
  number: string;
}

export interface Group {
  id: string;
  name: string;
  code: string;
}

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

export type LessonKind = "lecture" | "seminar" | "lab";
export type WeekType = "weekly" | "odd" | "even";

export interface GeneratedLesson {
  id: string; // temporary ID for preview
  weekday: Weekday;
  time_slot_id: string;
  slot_number: number;
  start_time: string;
  end_time: string;
  subject_id: string;
  subject_label: string;
  teacher_id: string;
  teacher_label: string;
  classroom_id: string;
  classroom_label: string;
  lesson_kind: LessonKind;
  week_type: WeekType;
  subgroup: number | null;
  notes: string;
}

export interface ScheduleGeneratorConfig {
  groupId: string;
  semesterId: string;
  shift: "shift1" | "shift2";
  weekdays: Weekday[];
  overwriteExisting?: boolean;
}

export interface ScheduleGenerationResult {
  lessons: GeneratedLesson[];
  errors: string[];
}

/**
 * Calculate available slots for a given shift
 * Shift 1: slots 1-3 (08:00–13:00/14:00)
 * Shift 2: slots 4-7 (13:00–18:00/19:00)
 */
export function getShiftSlots(
  slots: TimeSlot[],
  shift: "shift1" | "shift2"
): TimeSlot[] {
  const shiftSlotMap: Record<"shift1" | "shift2", number[]> = {
    shift1: [1, 2, 3],
    shift2: [4, 5, 6, 7],
  };

  const slotNumbers = shiftSlotMap[shift];
  return slots
    .filter((slot) => slotNumbers.includes(slot.slot_number))
    .sort((a, b) => a.slot_number - b.slot_number);
}

/**
 * Calculate time overlap between two lessons
 * Returns true if they overlap
 */
export function hasTimeOverlap(
  start1: string,
  end1: string,
  start2: string,
  end2: string
): boolean {
  const timeToMinutes = (time: string): number => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };

  const s1 = timeToMinutes(start1);
  const e1 = timeToMinutes(end1);
  const s2 = timeToMinutes(start2);
  const e2 = timeToMinutes(end2);

  return !(e1 <= s2 || e2 <= s1);
}

/**
 * Generate a schedule based on configuration
 * Distributes lessons across weekdays and available slots
 * Using round-robin assignment for subjects, teachers, and classrooms
 */
export function generateSchedule(
  config: ScheduleGeneratorConfig,
  slots: TimeSlot[],
  subjects: Subject[],
  teachers: Teacher[],
  classrooms: Classroom[]
): ScheduleGenerationResult {
  const errors: string[] = [];

  // Validation
  if (!config.groupId) errors.push("Гурӯҳро интихоб кунед.");
  if (!config.semesterId) errors.push("Семестрро интихоб кунед.");
  if (!config.shift) errors.push("Басти дарсӣ интихоб кунед.");
  if (!config.weekdays || config.weekdays.length === 0) {
    errors.push("Ҳадди ақал як рӯзро интихоб кунед.");
  }
  if (config.weekdays && config.weekdays.length > 6) {
    errors.push("Ҳадди аксар 6 рӯз интихоб кунед.");
  }
  if (subjects.length === 0) errors.push("Фанҳо барои генератсия вуҷуд надоранд.");
  if (teachers.length === 0) errors.push("Омӯзгорон барои генератсия вуҷуд надоранд.");
  if (classrooms.length === 0) errors.push("Ҳуҷраҳо барои генератсия вуҷуд надоранд.");

  if (errors.length > 0) {
    return { lessons: [], errors };
  }

  const shiftSlots = getShiftSlots(slots, config.shift);
  if (shiftSlots.length === 0) {
    return {
      lessons: [],
      errors: ["Барои баст слотҳои дастрас вуҷуд надоранд."],
    };
  }

  const lessons: GeneratedLesson[] = [];
  let subjectIndex = 0;
  let teacherIndex = 0;
  let classroomIndex = 0;
  let kindIndex = 0;
  const kinds: LessonKind[] = ["lecture", "seminar", "lab"];

  config.weekdays.forEach((weekday, dayIndex) => {
    shiftSlots.forEach((slot, slotIndex) => {
      const subject = subjects[subjectIndex % subjects.length];
      const teacher = teachers[teacherIndex % teachers.length];
      const classroom = classrooms[classroomIndex % classrooms.length];
      const lesson_kind = kinds[kindIndex % kinds.length];

      const lesson: GeneratedLesson = {
        id: `${weekday}_${slot.id}`,
        weekday,
        time_slot_id: slot.id,
        slot_number: slot.slot_number,
        start_time: slot.start_time,
        end_time: slot.end_time,
        subject_id: subject.id,
        subject_label: `${subject.code} — ${subject.name_tg}`,
        teacher_id: teacher.user_id,
        teacher_label: `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim(),
        classroom_id: classroom.id,
        classroom_label: `${classroom.building}-${classroom.number}`,
        lesson_kind,
        week_type: "weekly",
        subgroup: null,
        notes: "Генератсияшуда. Лутфан тафсилот ва мавқеро баъдан санҷед.",
      };

      lessons.push(lesson);

      subjectIndex++;
      teacherIndex++;
      classroomIndex++;
      kindIndex++;
    });
  });

  return { lessons, errors: [] };
}

/**
 * Get shift label with time range
 */
export function getShiftLabel(
  shift: "shift1" | "shift2",
  slots: TimeSlot[]
): string {
  const shiftSlots = getShiftSlots(slots, shift);
  if (!shiftSlots.length) {
    return shift === "shift1" ? "Басти 1" : "Басти 2";
  }
  const start = shiftSlots[0].start_time.slice(0, 5);
  const end = shiftSlots[shiftSlots.length - 1].end_time.slice(0, 5);
  return `${shift === "shift1" ? "Басти 1" : "Басти 2"} (${start}–${end})`;
}

/**
 * Format time for display (HH:MM:SS -> HH:MM)
 */
export function formatTime(time: string): string {
  return time.slice(0, 5);
}

/**
 * Calculate lessons per day
 */
export function getLessonsPerDay(shiftSlots: TimeSlot[]): number {
  return shiftSlots.length;
}
