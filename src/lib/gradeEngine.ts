/**
 * Centralized grade calculation engine.
 * Formula: Final = ((R1 + R2) / 4 - 1) + (E / 2 + 1)
 * Used consistently across result cards, transcripts, reports, dashboards, exports.
 */

export function computeFinalScore(r1: number, r2: number, exam: number): number {
  return (r1 + r2) / 4 - 1 + (exam / 2 + 1);
}

export interface GradeResult {
  numeric: number;
  letter: string;
  label: string;
  labelTg: string;
  pass: boolean;
}

export function scoreToGrade(score: number): GradeResult {
  if (score >= 90) return { numeric: 5, letter: "A", label: "Excellent",    labelTg: "Аъло",         pass: true };
  if (score >= 76) return { numeric: 4, letter: "B", label: "Good",         labelTg: "Хуб",          pass: true };
  if (score >= 70) return { numeric: 3, letter: "C", label: "Satisfactory", labelTg: "Қаноатбахш",   pass: true };
  if (score >= 50) return { numeric: 2, letter: "D", label: "Weak",         labelTg: "Заиф",         pass: false };
  return             { numeric: 1, letter: "F", label: "Fail",          labelTg: "Қаноатбахш нест", pass: false };
}

export function computeAndGrade(r1: number, r2: number, exam: number): GradeResult & { finalScore: number } {
  const finalScore = computeFinalScore(r1, r2, exam);
  return { finalScore, ...scoreToGrade(finalScore) };
}
