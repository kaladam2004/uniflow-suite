/**
 * Custom calculated columns: a name + a `{column_key}` template string.
 * Values are computed by plain placeholder substitution against each row —
 * intentionally NOT `eval`/`Function`-based, so it's safe to run on
 * user-supplied templates.
 */
export interface CalculatedColumn {
  key:      string; // synthetic, prefixed "calc_"
  label:    string;
  template: string; // e.g. "{first_name} {last_name}"
}

let seq = 0;
export function makeCalculatedColumn(label: string, template: string): CalculatedColumn {
  seq += 1;
  const slug = label.toLowerCase().replace(/[^a-z0-9а-яёғқӣӯҷҳ]+/gi, "_").replace(/^_+|_+$/g, "") || `col${seq}`;
  return { key: `calc_${slug}_${seq}`, label, template };
}

export function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return [...new Set(matches.map(m => m.slice(1, -1)))];
}

export function evalCalculatedColumn(template: string, row: Record<string, unknown>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    const v = row[key];
    if (v === null || v === undefined) return "";
    return typeof v === "object" ? JSON.stringify(v) : String(v);
  });
}

export function applyCalculatedColumns(
  rows: Record<string, unknown>[],
  calcCols: CalculatedColumn[],
): Record<string, unknown>[] {
  if (calcCols.length === 0) return rows;
  return rows.map(row => {
    const out = { ...row };
    for (const c of calcCols) out[c.key] = evalCalculatedColumn(c.template, row);
    return out;
  });
}
