/**
 * Schedule Validator
 * Handles conflict detection and schedule validation
 */

import { GeneratedLesson, hasTimeOverlap } from "./scheduleGenerator";

export interface ExistingLesson {
  id: string;
  weekday: string;
  time_slot_id: string;
  week_type: string;
  teacher_id: string;
  classroom_id: string | null;
  group_id: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Check for conflicts between generated lessons and existing lessons
 */
export function validateScheduleConflicts(
  generatedLessons: GeneratedLesson[],
  existingLessons: ExistingLesson[],
  groupId: string,
  overwriteExisting: boolean = false
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!generatedLessons.length) {
    return {
      isValid: false,
      errors: ["Жадвал барои тасдиқ вуҷуд надорад."],
      warnings: [],
    };
  }

  // Track duplicate assignments within generated lessons
  const generatedKeys = new Set<string>();
  const teacherTimeMap = new Map<string, Set<string>>();
  const classroomTimeMap = new Map<string, Set<string>>();

  generatedLessons.forEach((lesson) => {
    const key = `${lesson.weekday}_${lesson.time_slot_id}_${lesson.week_type}`;

    // Check internal duplicates
    if (generatedKeys.has(key)) {
      errors.push(
        `Дупликат: ${lesson.weekday} слот ${lesson.slot_number} ду бор ба кор аён шудааст.`
      );
    }
    generatedKeys.add(key);

    // Check teacher conflicts
    if (!teacherTimeMap.has(lesson.teacher_id)) {
      teacherTimeMap.set(lesson.teacher_id, new Set());
    }
    const teacherSlots = teacherTimeMap.get(lesson.teacher_id)!;
    if (teacherSlots.has(key)) {
      errors.push(
        `Конфликти омӯзгор: ${lesson.teacher_label} дар ${lesson.weekday} слот ${lesson.slot_number} аллакай заин аст.`
      );
    }
    teacherSlots.add(key);

    // Check classroom conflicts
    if (lesson.classroom_id) {
      if (!classroomTimeMap.has(lesson.classroom_id)) {
        classroomTimeMap.set(lesson.classroom_id, new Set());
      }
      const classroomSlots = classroomTimeMap.get(lesson.classroom_id)!;
      if (classroomSlots.has(key)) {
        errors.push(
          `Конфликти ҳуҷра: ${lesson.classroom_label} дар ${lesson.weekday} слот ${lesson.slot_number} аллакай заин аст.`
        );
      }
      classroomSlots.add(key);
    }
  });

  // Check against existing lessons if not overwriting
  if (!overwriteExisting && existingLessons.length > 0) {
    const existingKeys = new Set(
      existingLessons.map((l) => `${l.weekday}_${l.time_slot_id}_${l.week_type}`)
    );

    generatedLessons.forEach((lesson) => {
      const key = `${lesson.weekday}_${lesson.time_slot_id}_${lesson.week_type}`;
      if (existingKeys.has(key)) {
        errors.push(
          `Конфликт бо ҷадвали мавҷуда: ${lesson.weekday} слот ${lesson.slot_number} аллакай ишғол шудааст.`
        );
      }
    });
  }

  // Check time overlaps for the same classroom
  const classroomLessons = new Map<string, GeneratedLesson[]>();
  generatedLessons.forEach((lesson) => {
    if (!lesson.classroom_id) return;
    if (!classroomLessons.has(lesson.classroom_id)) {
      classroomLessons.set(lesson.classroom_id, []);
    }
    classroomLessons.get(lesson.classroom_id)!.push(lesson);
  });

  classroomLessons.forEach((lessons) => {
    for (let i = 0; i < lessons.length; i++) {
      for (let j = i + 1; j < lessons.length; j++) {
        const l1 = lessons[i];
        const l2 = lessons[j];
        if (
          l1.weekday === l2.weekday &&
          l1.week_type === l2.week_type &&
          hasTimeOverlap(l1.start_time, l1.end_time, l2.start_time, l2.end_time)
        ) {
          errors.push(
            `Вақт ба ҳам порида шуда: ${l1.classroom_label} ${l1.weekday} вақти ${l1.start_time} - ${l2.start_time}`
          );
        }
      }
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate individual lesson properties
 */
export function validateLesson(lesson: GeneratedLesson): string[] {
  const errors: string[] = [];

  if (!lesson.subject_id) errors.push("Фан аниқ ништ.");
  if (!lesson.teacher_id) errors.push("Омӯзгор аниқ ништ.");
  if (!lesson.classroom_id) errors.push("Ҳуҷра аниқ ништ.");
  if (!lesson.time_slot_id) errors.push("Слот вақт аниқ ништ.");
  if (!lesson.weekday) errors.push("Рӯз аниқ ништ.");
  if (!lesson.week_type) errors.push("Навъи ҳафта аниқ ништ.");
  if (!lesson.lesson_kind) errors.push("Қисми дарс аниқ ништ.");

  return errors;
}

/**
 * Comprehensive schedule validation
 */
export function validateCompleteSchedule(
  lessons: GeneratedLesson[],
  existingLessons: ExistingLesson[],
  groupId: string,
  overwriteExisting: boolean = false
): ValidationResult {
  const allErrors: string[] = [];
  const allWarnings: string[] = [];

  // Validate individual lessons
  lessons.forEach((lesson, index) => {
    const lessonErrors = validateLesson(lesson);
    allErrors.push(
      ...lessonErrors.map((e) => `Дарс ${index + 1}: ${e}`)
    );
  });

  // Validate conflicts
  const conflictValidation = validateScheduleConflicts(
    lessons,
    existingLessons,
    groupId,
    overwriteExisting
  );
  allErrors.push(...conflictValidation.errors);
  allWarnings.push(...conflictValidation.warnings);

  return {
    isValid: allErrors.length === 0,
    errors: allErrors,
    warnings: allWarnings,
  };
}

/**
 * Format validation result for display
 */
export function formatValidationErrors(errors: string[]): string {
  return errors.join("\n");
}

/**
 * Get validation summary
 */
export function getValidationSummary(
  validation: ValidationResult
): { success: boolean; message: string; count: number } {
  if (validation.isValid) {
    return {
      success: true,
      message: "Ҷадвал маълум шуд.",
      count: 0,
    };
  }

  return {
    success: false,
    message: `${validation.errors.length} хатолар ёфт шуд.`,
    count: validation.errors.length,
  };
}
