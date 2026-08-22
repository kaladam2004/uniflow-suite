/* ══════════════════════════════════════════════════════════════════════
   University Performance Command Center — намудҳои муштарак
   ══════════════════════════════════════════════════════════════════════ */

export const STATUS = {
  good:     { bg: "hsl(160 84% 39% / 0.1)", color: "hsl(160 84% 30%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.1)",  color: "hsl(38 92% 40%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 48%)"   },
  neutral:  { bg: "hsl(243 75% 59% / 0.1)", color: "hsl(243 70% 52%)" },
} as const;
export type Tone = keyof typeof STATUS;
export const PRIMARY = "hsl(243 75% 59%)";

export const SEMESTER_LABEL: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

export const RISK_LABEL: Record<string, string> = { low: "Паст", medium: "Миёна", high: "Баланд", critical: "Критикӣ" };
export const RISK_STYLE: Record<string, { bg: string; color: string }> = {
  low:      { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  medium:   { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  high:     { bg: "hsl(24 94% 53% / 0.12)",  color: "hsl(24 90% 42%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)"   },
};

export const LOW_SCORE = 60, LOW_PASS = 70, LOW_ATTEND = 75, STEEP_DROP = 3;

export type PillarKey = "academic" | "enrollment" | "hr" | "finance" | "governance" | "risk";

export interface PillarDef { key: PillarKey; label: string; short: string }
export const PILLARS: PillarDef[] = [
  { key: "academic",   label: "Академӣ ва сифати таълим",         short: "Академия" },
  { key: "enrollment", label: "Қабул, нигоҳдорӣ ва хатм",          short: "Контингент" },
  { key: "hr",         label: "Кадрҳо ва сифати таълимдиҳӣ",       short: "Кадрҳо" },
  { key: "finance",    label: "Молия ва устуворӣ",                 short: "Молия" },
  { key: "governance", label: "Идоракунӣ ва иҷрои қарорҳо",        short: "Идоракунӣ" },
  { key: "risk",       label: "Хатари таҳсилӣ",                    short: "Хатар" },
];

export interface SemesterOpt { id: string; type: string; start_date: string; end_date: string; isCurrent: boolean; yearName: string }
export interface ResultRow { student_id: string; subject_id: string; semester_id: string; final_score: number; is_passed: boolean }
export interface TrendPoint { x: number; label: string; avgScore: number; passRate: number; semesterId: string }

export interface FacultyLite { id: string; code: string; name_tg: string }
export interface DepartmentLite { id: string; code: string; name_tg: string; faculty_id: string }
export interface GroupLite { id: string; code: string; name: string; course: number; faculty_id: string }
export interface StudentLite { id: string; group_id: string; faculty_id: string; status: string; admission_year: number; funding_type: string }

/* ── Drill (муштарак, вале ҳар pillar танҳо зинаҳои воқеии худро истифода мебарад) ── */
export type DrillLevel = "university" | "faculty" | "department" | "group";
export interface Drill { level: DrillLevel; facultyId?: string; departmentId?: string; groupId?: string }

export interface AlertItem { severity: Tone; text: string; onClick?: () => void }

/* ── Натиҷаи ҳисоби ҳар pillar барои Health Summary ── */
export interface PillarHealth { tone: Tone; headline: string; sub: string }
