import type { ColDef } from "../registry/types";

/**
 * Infers a logical group for a column when the registry doesn't declare one
 * explicitly. Deterministic, key/type-based — not a hand-maintained table,
 * so it covers all ~95 datasets (including the ~65 "long tail" ones whose
 * columns are auto-discovered at export time) without per-dataset upkeep.
 */
export function inferGroup(col: ColDef): string {
  if (col.group) return col.group;
  const k = col.key.toLowerCase();

  if (k === "id" || k.endsWith("_id_number") || ["code", "title", "name", "name_tg", "name_ru", "full_name"].includes(k)) {
    return "Асосӣ";
  }
  if (k.endsWith("_id") || k === "user_id") return "Робита";
  if (col.type === "date" || k.endsWith("_at") || k.endsWith("_date")) return "Санаҳо";
  if (col.type === "boolean" || k.includes("status") || k.includes("condition") || k === "is_active") return "Ҳолат";
  if (["amount", "salary", "price", "value", "currency", "balance", "score", "gpa"].some(t => k.includes(t))) return "Молия ва баҳо";
  if (["phone", "email", "address", "location", "workplace"].some(t => k.includes(t))) return "Тамос";
  return "Дигар";
}

export function groupColumns(cols: ColDef[]): Map<string, ColDef[]> {
  const map = new Map<string, ColDef[]>();
  for (const c of cols) {
    const g = inferGroup(c);
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(c);
  }
  return map;
}

const GROUP_ORDER = ["Асосӣ", "Ҳолат", "Молия ва баҳо", "Тамос", "Санаҳо", "Робита", "Дигар"];
export function sortGroupKeys(keys: string[]): string[] {
  return [...keys].sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
}
