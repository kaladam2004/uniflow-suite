import { useState, useCallback } from "react";
import { GeneratedLesson, ScheduleGeneratorConfig, generateSchedule } from "@/lib/scheduleGenerator";
import { validateCompleteSchedule, ExistingLesson, ValidationResult } from "@/lib/scheduleValidator";

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

export interface UseScheduleGeneratorProps {
  onScheduleGenerated?: (lessons: GeneratedLesson[]) => void;
  onScheduleSaved?: () => void;
}

export interface UseScheduleGeneratorReturn {
  // Configuration state
  groupId: string;
  setGroupId: (id: string) => void;
  semesterId: string;
  setSemesterId: (id: string) => void;
  shift: "shift1" | "shift2" | "";
  setShift: (shift: "shift1" | "shift2" | "") => void;
  selectedWeekdays: Record<Weekday, boolean>;
  setSelectedWeekday: (weekday: Weekday, selected: boolean) => void;
  toggleAllWeekdays: () => void;
  overwriteExisting: boolean;
  setOverwriteExisting: (value: boolean) => void;

  // Preview state
  previewLessons: GeneratedLesson[];
  previewErrors: string[];
  previewValidation: ValidationResult | null;
  isPreviewing: boolean;

  // Saving state
  isSaving: boolean;
  saveError: string | null;

  // Actions
  generatePreview: (config: {
    slots: Array<{ id: string; slot_number: number; start_time: string; end_time: string }>;
    subjects: Array<{ id: string; code: string; name_tg: string; name_ru: string }>;
    teachers: Array<{ user_id: string; first_name: string | null; last_name: string | null }>;
    classrooms: Array<{ id: string; building: string; number: string }>;
  }) => void;

  validateSchedule: (
    existingLessons: ExistingLesson[]
  ) => ValidationResult;

  updatePreviewLesson: (lesson: GeneratedLesson) => void;
  swapPreviewLessons: (lesson1Id: string, lesson2Id: string) => void;
  clearPreview: () => void;

  saveSchedule: () => Promise<GeneratedLesson[] | null>;
}

export function useScheduleGenerator(
  props?: UseScheduleGeneratorProps
): UseScheduleGeneratorReturn {
  // Configuration state
  const [groupId, setGroupId] = useState<string>("");
  const [semesterId, setSemesterId] = useState<string>("");
  const [shift, setShift] = useState<"shift1" | "shift2" | "">("");
  const [selectedWeekdays, setSelectedWeekdays] = useState<Record<Weekday, boolean>>({
    monday: false,
    tuesday: false,
    wednesday: false,
    thursday: false,
    friday: false,
    saturday: false,
  });
  const [overwriteExisting, setOverwriteExisting] = useState(false);

  // Preview state
  const [previewLessons, setPreviewLessons] = useState<GeneratedLesson[]>([]);
  const [previewErrors, setPreviewErrors] = useState<string[]>([]);
  const [previewValidation, setPreviewValidation] = useState<ValidationResult | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Weekday management
  const setSelectedWeekday = useCallback((weekday: Weekday, selected: boolean) => {
    setSelectedWeekdays((prev) => ({ ...prev, [weekday]: selected }));
  }, []);

  const toggleAllWeekdays = useCallback(() => {
    const allSelected = Object.values(selectedWeekdays).every((v) => v);
    if (allSelected) {
      // Unselect all
      setSelectedWeekdays({
        monday: false,
        tuesday: false,
        wednesday: false,
        thursday: false,
        friday: false,
        saturday: false,
      });
    } else {
      // Select all
      setSelectedWeekdays({
        monday: true,
        tuesday: true,
        wednesday: true,
        thursday: true,
        friday: true,
        saturday: true,
      });
    }
  }, [selectedWeekdays]);

  // Generate preview
  const generatePreview = useCallback(
    (config: {
      slots: Array<{ id: string; slot_number: number; start_time: string; end_time: string }>;
      subjects: Array<{ id: string; code: string; name_tg: string; name_ru: string }>;
      teachers: Array<{ user_id: string; first_name: string | null; last_name: string | null }>;
      classrooms: Array<{ id: string; building: string; number: string }>;
    }) => {
      setIsPreviewing(true);
      setSaveError(null);

      const selectedDays = Object.entries(selectedWeekdays)
        .filter(([_, selected]) => selected)
        .map(([day]) => day as Weekday);

      const scheduleConfig: ScheduleGeneratorConfig = {
        groupId,
        semesterId,
        shift: shift as "shift1" | "shift2",
        weekdays: selectedDays,
      };

      const result = generateSchedule(
        scheduleConfig,
        config.slots,
        config.subjects,
        config.teachers,
        config.classrooms
      );

      if (result.errors.length > 0) {
        setPreviewErrors(result.errors);
        setPreviewLessons([]);
      } else {
        setPreviewErrors([]);
        setPreviewLessons(result.lessons);
        props?.onScheduleGenerated?.(result.lessons);
      }

      setIsPreviewing(false);
    },
    [groupId, semesterId, shift, selectedWeekdays, props]
  );

  // Validate schedule
  const validateSchedule = useCallback(
    (existingLessons: ExistingLesson[]): ValidationResult => {
      const validation = validateCompleteSchedule(
        previewLessons,
        existingLessons,
        groupId,
        overwriteExisting
      );
      setPreviewValidation(validation);
      return validation;
    },
    [previewLessons, groupId, overwriteExisting]
  );

  // Update individual lesson
  const updatePreviewLesson = useCallback((updatedLesson: GeneratedLesson) => {
    setPreviewLessons((prev) =>
      prev.map((lesson) =>
        lesson.id === updatedLesson.id ? updatedLesson : lesson
      )
    );
  }, []);

  // Swap lessons
  const swapPreviewLessons = useCallback((lesson1Id: string, lesson2Id: string) => {
    setPreviewLessons((prev) => {
      const idx1 = prev.findIndex((l) => l.id === lesson1Id);
      const idx2 = prev.findIndex((l) => l.id === lesson2Id);

      if (idx1 === -1 || idx2 === -1) return prev;

      const next = [...prev];
      [next[idx1], next[idx2]] = [next[idx2], next[idx1]];
      return next;
    });
  }, []);

  // Clear preview
  const clearPreview = useCallback(() => {
    setPreviewLessons([]);
    setPreviewErrors([]);
    setPreviewValidation(null);
  }, []);

  // Save schedule
  const saveSchedule = useCallback(async (): Promise<GeneratedLesson[] | null> => {
    setIsSaving(true);
    setSaveError(null);

    try {
      // Validate before saving
      const validation = validateSchedule([]);
      if (!validation.isValid) {
        setSaveError("Ҷадвалда масаилҳо ҳастанд. Пеш аз нигоҳдорӣ исфо кунед.");
        setIsSaving(false);
        return null;
      }

      // Here you would normally call the Supabase API
      // For now, just return the lessons
      props?.onScheduleSaved?.();
      return previewLessons;
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Хатои номаълум ҳангоми сабт"
      );
      return null;
    } finally {
      setIsSaving(false);
    }
  }, [previewLessons, validateSchedule, props]);

  return {
    groupId,
    setGroupId,
    semesterId,
    setSemesterId,
    shift,
    setShift,
    selectedWeekdays,
    setSelectedWeekday,
    toggleAllWeekdays,
    overwriteExisting,
    setOverwriteExisting,

    previewLessons,
    previewErrors,
    previewValidation,
    isPreviewing,

    isSaving,
    saveError,

    generatePreview,
    validateSchedule,
    updatePreviewLesson,
    swapPreviewLessons,
    clearPreview,
    saveSchedule,
  };
}
