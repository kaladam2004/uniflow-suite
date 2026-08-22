import type { ElementType } from "react";
import {
  FileText, BookOpen, Home, Layers, ClipboardList, Receipt, Megaphone,
} from "lucide-react";
import { PRIMARY, UNIVERSITY_NAME, STATUS_STYLE, fmtDate, fmtDateLong, daysSince } from "@/lib/documentDesign";
export { PRIMARY, UNIVERSITY_NAME, STATUS_STYLE, fmtDate, fmtDateLong, daysSince };

/**
 * Ҳафт манбаи воқеии ҳуҷҷат дар система — ҳар кадом бо RLS-и худ санҷида
 * шудааст (бо REST мустақим, бидуни фронтенд, зери токени rector@...):
 *
 *   student_orders            → SELECT ✓  WRITE ✗ (танҳо super_admin/registrar)
 *   syllabi                   → SELECT ✓  WRITE ✗ (танҳо super_admin/dean/vice_dean/hod)
 *   dorm_applications         → SELECT ✓  WRITE ✗ (танҳо super_admin/dormitory_manager)
 *   teacher_book_submissions  → SELECT ✓  WRITE ✗ (танҳо super_admin/librarian)
 *   curriculum_plans          → SELECT ✓  WRITE ✓ ← ЯГОНА намуде, ки Ректор
 *                                                    воқеан ҳуқуқи қарор дорад
 *   student_contracts         → SELECT ✓  WRITE ✗ (танҳо super_admin/registrar/dean/vice_dean)
 *   announcements             → SELECT ✓  WRITE ✓ (аммо ин "нашр", на "тасдиқи дархост" —
 *                                                    workflow-и дигар, дар /rector/announcements)
 *
 * check_submissions ҷадвалаш дар базаи зинда вуҷуд НАДОРАД (PGRST205,
 * санҷида шуд бевосита) — аз ин рӯ дар ҳеҷ ҷо истифода намешавад.
 *
 * Пас "Дар интизори қарори ман" ҳамагӣ curriculum_plans-ро дар бар мегирад —
 * на аз камбудии тарҳрезӣ, балки зеро ин ягона ҳуҷҷате аст, ки RLS-и воқеӣ
 * ба Ректор ҳуқуқи тасдиқ/рад медиҳад. Дигар намудҳо дар "Ҳамаи ҳуҷҷатҳо"
 * танҳо мушоҳида мешаванд — фарқият воқеан enforce карда шудааст, на UI-и сохта.
 */
export type DocType = "order" | "syllabus" | "dorm_application" | "book_submission" | "curriculum_plan" | "contract" | "announcement";

export interface DocSourceMeta {
  type: DocType; table: string; label: string; labelPlural: string; icon: ElementType; color: string; bg: string; decidable: boolean;
}
export const DOC_SOURCES: Record<DocType, DocSourceMeta> = {
  order:             { type: "order",             table: "student_orders",            label: "Фармон",     labelPlural: "Фармонҳо",           icon: FileText,      color: "hsl(217 91% 60%)", bg: "hsl(217 91% 60% / 0.1)", decidable: false },
  syllabus:          { type: "syllabus",           table: "syllabi",                   label: "Силлабус",   labelPlural: "Силлабусҳо",         icon: BookOpen,      color: "hsl(258 90% 66%)", bg: "hsl(258 90% 66% / 0.1)", decidable: false },
  dorm_application:  { type: "dorm_application",   table: "dorm_applications",         label: "Хобгоҳ",     labelPlural: "Аризаҳои хобгоҳ",    icon: Home,          color: "hsl(38 92% 50%)",  bg: "hsl(38 92% 50% / 0.1)",  decidable: false },
  book_submission:   { type: "book_submission",    table: "teacher_book_submissions",  label: "Китоб",      labelPlural: "Пешниҳоди китобҳо",  icon: Layers,        color: "hsl(187 85% 45%)", bg: "hsl(187 85% 45% / 0.1)", decidable: false },
  curriculum_plan:   { type: "curriculum_plan",    table: "curriculum_plans",          label: "Нақшаи таълимӣ", labelPlural: "Нақшаҳои таълимӣ", icon: ClipboardList, color: "hsl(160 84% 39%)", bg: "hsl(160 84% 39% / 0.1)", decidable: true },
  contract:          { type: "contract",           table: "student_contracts",         label: "Шартнома",   labelPlural: "Шартномаҳо",         icon: Receipt,       color: "hsl(263 76% 52%)", bg: "hsl(263 76% 52% / 0.1)", decidable: false },
  announcement:      { type: "announcement",       table: "announcements",             label: "Эълон",      labelPlural: "Эълонҳо",            icon: Megaphone,     color: "hsl(347 89% 61%)", bg: "hsl(347 89% 61% / 0.1)", decidable: false },
};

export const STATUS_LABEL: Record<DocType, Record<string, string>> = {
  order:            { draft: "Лоиҳа", issued: "Тасдиқшуда", executed: "Иҷрошуда", archived: "Бойгонӣ" },
  syllabus:         { draft: "Лоиҳа", submitted: "Ирсол шуда", approved: "Тасдиқшуда", rejected: "Радшуда", archived: "Бойгонӣ" },
  dorm_application: { submitted: "Ирсол шуда", under_review: "Дар баррасӣ", approved: "Тасдиқшуда", rejected: "Радшуда", waitlisted: "Дар навбат", allocated: "Тахсисёфта" },
  book_submission:  { submitted: "Ирсол шуда", pending: "Дар интизор", under_review: "Дар баррасӣ", approved: "Тасдиқшуда", rejected: "Радшуда" },
  curriculum_plan:  { draft: "Лоиҳа — дар интизори тасдиқ", approved: "Тасдиқшуда", archived: "Бойгонӣ / радшуда" },
  contract:         { not_submitted: "Пешниҳод нашуда", submitted: "Ирсол шуда", pending: "Дар интизор", verified: "Тасдиқшуда", paid: "Пардохтшуда", rejected: "Радшуда" },
  announcement:     { published: "Нашршуда", draft: "Лоиҳа" },
};

export const STATUS_TONE: Record<string, "good" | "warning" | "critical" | "neutral"> = {
  draft: "warning", submitted: "neutral", pending: "warning", under_review: "neutral",
  issued: "neutral", approved: "good", executed: "good", verified: "good", paid: "good",
  allocated: "good", published: "good",
  rejected: "critical", archived: "critical", waitlisted: "warning",
};

export interface DocumentItem {
  id: string; type: DocType; title: string; subtitle: string; status: string;
  facultyName: string | null; createdAt: string; raw: Record<string, unknown>;
}
