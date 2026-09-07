/**
 * Content honesty for syllabi — never let a blank {} look "done".
 *
 * Real syllabi in this system come from three different sources (the manual
 * editor's own field keys, the AI generator's prompt schema, and at least
 * one older/different shape already seeded in the DB) that don't all use the
 * same JSON keys. Rather than assume one shape, this checks whether a
 * section holds ANY real string/array content at all — so a syllabus is
 * never mislabeled "complete" just because a form happens to read the wrong
 * key, and a genuinely empty section is never shown as if it were real
 * content. An audit this session found 291 of 292 syllabi have zero real
 * content in every section; this is the shared, single source of truth for
 * detecting that honestly across every page that lists or edits syllabi.
 */

export function hasContent(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.some(hasContent);
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).some(hasContent);
  return false;
}

export const SYLLABUS_CONTENT_SECTIONS: { key: string; label: string }[] = [
  { key: "objectives", label: "Ҳадафҳо" },
  { key: "section_iii_description", label: "Тавсиф ва натиҷаҳо" },
  { key: "section_v_content", label: "Мазмуни лексия" },
  { key: "section_vi_practice", label: "Семинар/амалӣ" },
  { key: "section_vii_coursework", label: "Супоришҳо" },
  { key: "section_viii_lab", label: "Лаборатория" },
  { key: "section_ix_literature", label: "Адабиёт" },
];

export type SyllabusCompletenessStatus = "missing" | "partial" | "complete";

export interface SyllabusCompleteness {
  filled: number;
  total: number;
  status: SyllabusCompletenessStatus;
  missingLabels: string[];
}

export function syllabusCompleteness(s: Record<string, unknown>, topicCount: number): SyllabusCompleteness {
  const filledSections = SYLLABUS_CONTENT_SECTIONS.filter((c) => hasContent(s[c.key])).length;
  const totalSignals = SYLLABUS_CONTENT_SECTIONS.length + 1; // + weekly topics
  const filled = filledSections + (topicCount > 0 ? 1 : 0);
  const status: SyllabusCompletenessStatus =
    filled === 0 ? "missing" : filled === totalSignals ? "complete" : "partial";
  return {
    filled,
    total: totalSignals,
    status,
    missingLabels: SYLLABUS_CONTENT_SECTIONS.filter((c) => !hasContent(s[c.key])).map((c) => c.label),
  };
}

export const SYLLABUS_COMPLETENESS_LABEL: Record<SyllabusCompletenessStatus, string> = {
  missing: "МАЪЛУМОТ НЕСТ",
  partial: "Нопурра",
  complete: "Пурра",
};

export const SYLLABUS_COMPLETENESS_PAL: Record<SyllabusCompletenessStatus, { bg: string; color: string }> = {
  missing:  { bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)" },
  partial:  { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)" },
  complete: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
};
