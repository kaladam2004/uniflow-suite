/**
 * Centralized grade calculation engine.
 * Formula: Final = ((R1 + R2) / 4 - 1) + (E / 2 + 1)
 * Grade thresholds: A≥90, B≥76, C≥70, D≥50, F<50
 * Used consistently across result cards, transcripts, reports, dashboards, exports.
 */

export function computeFinalScore(r1: number, r2: number, exam: number): number {
  const safeR1   = Math.max(0, Math.min(100, r1   ?? 0));
  const safeR2   = Math.max(0, Math.min(100, r2   ?? 0));
  const safeExam = Math.max(0, Math.min(100, exam ?? 0));
  const raw = (safeR1 + safeR2) / 4 - 1 + (safeExam / 2 + 1);
  return Math.round(raw * 100) / 100;
}

export interface GradeResult {
  numeric: number;
  letter: string;
  label: string;
  labelTg: string;
  pass: boolean;
}

export function scoreToGrade(score: number): GradeResult {
  const s = score ?? 0;
  if (s >= 90) return { numeric: 5, letter: "A", label: "Excellent",    labelTg: "Аъло",            pass: true  };
  if (s >= 76) return { numeric: 4, letter: "B", label: "Good",         labelTg: "Хуб",             pass: true  };
  if (s >= 70) return { numeric: 3, letter: "C", label: "Satisfactory", labelTg: "Қаноатбахш",      pass: true  };
  if (s >= 50) return { numeric: 2, letter: "D", label: "Weak",         labelTg: "Заиф",            pass: true  };
  return         { numeric: 1, letter: "F", label: "Fail",          labelTg: "Қаноатбахш нест", pass: false };
}

export function computeAndGrade(r1: number, r2: number, exam: number): GradeResult & { finalScore: number } {
  const finalScore = computeFinalScore(r1, r2, exam);
  return { finalScore, ...scoreToGrade(finalScore) };
}

/** Grade color for Tailwind className */
export function gradeColor(letter: string | null | undefined): string {
  switch (letter) {
    case "A": return "text-emerald-600";
    case "B": return "text-blue-600";
    case "C": return "text-amber-600";
    case "D": return "text-orange-500";
    case "F": return "text-rose-600";
    default:  return "text-gray-400";
  }
}
