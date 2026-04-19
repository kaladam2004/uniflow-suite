import { useTranslation } from "react-i18next";
import { Database } from "@/integrations/supabase/types";

type Weekday = Database["public"]["Enums"]["weekday"];
type WeekType = Database["public"]["Enums"]["week_type"];
type StudyForm = Database["public"]["Enums"]["study_form"];
type FundingType = Database["public"]["Enums"]["funding_type"];
type ClassroomType = Database["public"]["Enums"]["classroom_type"];
type SemesterType = Database["public"]["Enums"]["semester_type"];
type ExamType = Database["public"]["Enums"]["exam_type"];
type CurriculumStatus = Database["public"]["Enums"]["curriculum_status"];
type AttendanceStatus = Database["public"]["Enums"]["attendance_status"];
type GradeKind = Database["public"]["Enums"]["grade_kind"];
type ExamSession = Database["public"]["Enums"]["exam_session"];
type StudentStatus = Database["public"]["Enums"]["student_status"];

export const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat"];
export const WEEK_TYPES: WeekType[] = ["weekly", "odd", "even"];
export const STUDY_FORMS: StudyForm[] = ["full_time", "part_time", "evening", "distance"];
export const FUNDING_TYPES: FundingType[] = ["budget", "contract", "grant"];
export const CLASSROOM_TYPES: ClassroomType[] = ["lecture", "seminar", "laboratory", "computer", "sport", "other"];
export const SEMESTER_TYPES: SemesterType[] = ["autumn", "spring", "summer"];
export const EXAM_TYPES: ExamType[] = ["exam", "differentiated_credit", "credit", "coursework"];
export const CURRICULUM_STATUSES: CurriculumStatus[] = ["draft", "approved", "archived"];
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ["present", "absent", "late", "excused"];
export const GRADE_KINDS: GradeKind[] = ["oral", "written", "homework", "control", "lab", "srs"];
export const EXAM_SESSIONS: ExamSession[] = ["regular", "retake1", "retake2", "commission"];
export const STUDENT_STATUSES: StudentStatus[] = ["active", "academic_leave", "expelled", "graduated", "transferred"];
export const LESSON_KINDS = ["lecture", "seminar", "lab", "consultation"] as const;

export function useEnumLabels() {
  const { t } = useTranslation();
  return {
    weekday: (v: Weekday) => t(`weekday.${v}`),
    weekType: (v: WeekType) => t(`weekType.${v}`),
    studyForm: (v: StudyForm) => t(`studyForm.${v}`),
    fundingType: (v: FundingType) => t(`fundingType.${v}`),
    classroomType: (v: ClassroomType) => t(`classroomType.${v}`),
    semesterType: (v: SemesterType) => t(`semesterType.${v}`),
    examType: (v: ExamType) => t(`examType.${v}`),
    curriculumStatus: (v: CurriculumStatus) => t(`curriculumStatus.${v}`),
    attendance: (v: AttendanceStatus) => t(`attendance.${v}`),
    gradeKind: (v: GradeKind) => t(`gradeKind.${v}`),
    examSession: (v: ExamSession) => t(`examSession.${v}`),
    studentStatus: (v: StudentStatus) => t(`studentStatus.${v}`),
    lessonKind: (v: string) => t(`lessonKind.${v}`),
  };
}

export function letterGradeColor(letter: string | null): string {
  switch (letter) {
    case "A": return "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30";
    case "B": return "text-sky-600 bg-sky-50 dark:bg-sky-950/30";
    case "C": return "text-amber-600 bg-amber-50 dark:bg-amber-950/30";
    case "D": return "text-orange-600 bg-orange-50 dark:bg-orange-950/30";
    case "F": return "text-destructive bg-destructive/10";
    default: return "text-muted-foreground bg-muted";
  }
}
