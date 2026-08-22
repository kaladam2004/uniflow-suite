/**
 * Забони ягонаи визуалии "Ҳуҷҷати расмии идорӣ" (Enterprise Document Viewer) —
 * аввал барои Rector Executive Document & Approval Center сохта шуд
 * (/rector/orders), ҳоло ҳамчун манбаи ягонаи ҳақиқат барои ҳар ҷое, ки
 * ҳуҷҷат ҳамчун санади A4 (на popup/form) нишон дода мешавад — аз ҷумла
 * Super Admin Document & Approval Operations Center (/super-admin/approvals).
 */
export const PRIMARY = "hsl(243 75% 59%)";
export const UNIVERSITY_NAME = "SMART UMS";

export const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  good:     { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)"   },
  neutral:  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
};

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tg-TJ", { day: "2-digit", month: "short", year: "numeric" });
}
export function fmtDateLong(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tg-TJ", { day: "2-digit", month: "long", year: "numeric" });
}
export function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
}
