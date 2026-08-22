import { ResultRow, SemesterOpt, SEMESTER_LABEL, TrendPoint } from "./types";

export function avgOf(nums: number[]): number | null {
  return nums.length ? +(nums.reduce((a, x) => a + x, 0) / nums.length).toFixed(1) : null;
}

export function attendanceRateFor(ids: string[], byStudent: Map<string, { present: number; total: number }>): number | null {
  let present = 0, total = 0;
  for (const id of ids) { const c = byStudent.get(id); if (c) { present += c.present; total += c.total; } }
  return total > 0 ? Math.round((present / total) * 100) : null;
}

export function atRiskCountFor(ids: string[], byId: Map<string, number>): number {
  return ids.filter(id => byId.has(id)).length;
}

export function linearForecastNext(points: { x: number; y: number }[]): number | null {
  const n = points.length;
  if (n < 3) return null;
  const sumX = points.reduce((a, p) => a + p.x, 0), sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0), sumXX = points.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  const nextX = points[points.length - 1].x + 1;
  return Math.max(0, Math.min(100, +(slope * nextX + intercept).toFixed(1)));
}

export function computeTrend(results: ResultRow[], semesters: SemesterOpt[], studentFilter?: Set<string>): TrendPoint[] {
  const rows = studentFilter ? results.filter(r => studentFilter.has(r.student_id)) : results;
  const bySem = new Map<string, { scores: number[]; passed: number; total: number }>();
  for (const r of rows) {
    const b = bySem.get(r.semester_id) ?? { scores: [], passed: 0, total: 0 };
    b.scores.push(Number(r.final_score)); b.total++; if (r.is_passed) b.passed++;
    bySem.set(r.semester_id, b);
  }
  return semesters
    .filter(s => (bySem.get(s.id)?.total ?? 0) > 0)
    .map((s, i) => {
      const b = bySem.get(s.id)!;
      return {
        x: i,
        label: `${SEMESTER_LABEL[s.type] ?? s.type} ${(s.yearName ?? "").slice(0, 9)}`,
        avgScore: avgOf(b.scores) ?? 0,
        passRate: Math.round((b.passed / b.total) * 100),
        semesterId: s.id,
      };
    });
}

export function weeksBetween(startDate: string, endDate: string): number {
  const ms = new Date(endDate).getTime() - new Date(startDate).getTime();
  return Math.max(1, Math.round(ms / (7 * 24 * 3600 * 1000)));
}

export function fmtMoney(n: number): string {
  return `${n.toLocaleString("tg-TJ", { maximumFractionDigits: 0 })} TJS`;
}

export function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.max(0, Math.round((Date.now() - new Date(dateStr).getTime()) / (24 * 3600 * 1000)));
}
