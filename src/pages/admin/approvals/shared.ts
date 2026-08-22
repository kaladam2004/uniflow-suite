/**
 * Document & Approval Operations Center (/super-admin/approvals) — конфиги
 * рӯйхати "Дар навбат". Худи ҳуҷҷат ҳамеша дар саҳифаи алоҳидаи
 * /super-admin/documents/:type/:id кушода мешавад (AdminDocumentViewerPage) —
 * ин ҷо танҳо метаданҳои сатри рӯйхат ҷамъ мешаванд, на рендери ҳуҷҷат.
 *
 * "check_submissions" қасдан дар ин рӯйхат НЕСТ — ҷадвалаш дар базаи зинда
 * вуҷуд надорад (санҷида шуд бевосита бо REST: 404 PGRST205). Саҳифаи
 * қаблӣ (ApprovalInboxPage) онро бе санҷиши error механизм fetch мекард,
 * ки ҳамеша натиҷаи холӣ медод — як "чипи мурда". Дар ин бозсозӣ хориҷ
 * карда шуд, зеро маълумоти воқеӣ бояд истифода шавад, на placeholder.
 */
import type { ElementType } from "react";
import { BookOpen, FileText, Home, Layers, ClipboardList } from "lucide-react";
import type { DocType } from "@/pages/rector/documents/shared";
import type { AppRole } from "@/contexts/AuthContext";
import { ROLE_PRIORITY, ROLE_LABEL_TG } from "@/lib/access/accessMatrix";

export type Source = "syllabi" | "student_orders" | "dorm_applications" | "teacher_book_submissions" | "curriculum_plans";
export type NormStatus = "pending" | "approved" | "rejected";

export interface Item {
  id: string;
  src: Source;
  title: string;
  submitter: string;
  faculty: string | null;
  group: string | null;
  daysWaiting: number;
  slaHoursLeft: number;
  slaTargetDays: number;
  riskScore: number;
  rawStatus: string;
  norm: NormStatus;
  createdAt: string;
  reviewNotes: string | null;
  raw: Record<string, unknown>;
}

const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";

export const SRC: Record<Source, { label: string; icon: ElementType; color: string; slaDays: number; baseRisk: number }> = {
  student_orders:           { label: "Фармон",         icon: FileText,      color: BLUE,               slaDays: 5,  baseRisk: 5 },
  dorm_applications:        { label: "Хобгоҳ",         icon: Home,          color: AMBER,              slaDays: 7,  baseRisk: 3 },
  syllabi:                  { label: "Силлабус",       icon: BookOpen,      color: VIOLET,             slaDays: 7,  baseRisk: 2 },
  teacher_book_submissions: { label: "Китоб",          icon: Layers,        color: "hsl(187 85% 45%)", slaDays: 14, baseRisk: 1 },
  curriculum_plans:         { label: "Нақшаи таълимӣ", icon: ClipboardList, color: "hsl(160 84% 39%)", slaDays: 10, baseRisk: 4 },
};

/** Манбаи навбат → DocType-и Document Viewer (як марш барои ҳарду система). */
export const SRC_TO_DOCTYPE: Record<Source, DocType> = {
  student_orders: "order", syllabi: "syllabus", dorm_applications: "dorm_application",
  teacher_book_submissions: "book_submission", curriculum_plans: "curriculum_plan",
};

/**
 * Филтр аз рӯи сохтори ташкилотӣ — на аз рӯи навъи ҷадвал, балки аз рӯи
 * НАҚШИ воқеан масъул барои қарор (санҷидашуда бо RLS, дар shared.ts-и
 * /rector/documents ва decisionConfig.ts ҳуҷҷатонида шудааст). Рӯйхати
 * нақшҳо аз app_role-и ВОҚЕИИ система гирифта шудааст (ROLE_PRIORITY) —
 * на номҳои сохта. Нақшҳое, ки барои ин навбат масъул нестанд (донишҷӯ,
 * падару модар, куратор ва ғ.), низ нишон дода мешаванд (0 ҳуҷҷат) —
 * барои ростқавлӣ, на пинҳон кардани сохтори воқеӣ.
 */
export const ROLE_TO_SOURCES: Partial<Record<AppRole, Source[]>> = {
  super_admin: ["student_orders", "syllabi", "dorm_applications", "teacher_book_submissions", "curriculum_plans"],
  rector: ["curriculum_plans"],
  registrar: ["student_orders"],
  dean: ["syllabi"],
  vice_dean: ["syllabi"],
  head_of_department: ["syllabi"],
  dormitory_manager: ["dorm_applications"],
  librarian: ["teacher_book_submissions"],
};
export const ROLE_FILTER_ORDER: AppRole[] = ROLE_PRIORITY;
export { ROLE_LABEL_TG };

export const ORDER_TYPE: Record<string, string> = {
  admission: "Қабул", enroll: "Қабул", expulsion: "Ихроҷ", expel: "Ихроҷ",
  transfer: "Кӯчонидан", academic_leave: "Таътили академӣ",
  graduation: "Хатм", graduate: "Хатм", reinstatement: "Барқарорсозӣ",
  reinstate: "Барқарорсозӣ", other: "Дигар",
};

export const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", submitted: "Ирсол шуд", approved: "Тасдиқ",
  executed: "Иҷро шуд", archived: "Бойгонӣ", under_review: "Баррасӣ",
  rejected: "Рад шуд", pending: "Дар интизор", verified: "Тасдиқ",
  waitlisted: "Навбат", allocated: "Тахсис шуд", issued: "Тасдиқшуда",
};

export const TONE_STYLE: Record<NormStatus, { bg: string; color: string }> = {
  pending:  { bg: AMBER + "1F",   color: AMBER },
  approved: { bg: EMERALD + "1F", color: EMERALD },
  rejected: { bg: ROSE + "1F",    color: ROSE },
};
export { BLUE, AMBER, EMERALD, VIOLET, ROSE };

export const fmtDate  = (d?: string | null) => { try { return d ? new Date(d).toLocaleDateString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—"; } catch { return "—"; } };
export const fullName = (p: { first_name?: string | null; last_name?: string | null } | null | undefined) =>
  p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—";

export function toNorm(s: string): NormStatus {
  if (["draft", "submitted", "under_review", "pending", "not_submitted"].includes(s)) return "pending";
  if (["approved", "executed", "issued", "verified", "waitlisted", "allocated"].includes(s)) return "approved";
  return "rejected";
}

export function makeItem(
  id: string, src: Source, title: string, submitter: string,
  faculty: string | null, group: string | null,
  rawStatus: string, createdAt: string,
  reviewNotes: string | null, raw: Record<string, unknown>,
): Item {
  const cfg         = SRC[src];
  const daysWaiting = Math.max(0, Math.round((Date.now() - new Date(createdAt).getTime()) / 86_400_000));
  const expulMul    = src === "student_orders" && ["expulsion", "expel"].includes(String(raw.order_type ?? "")) ? 1.4 : 1;
  const riskScore   = Math.min(10, Math.round((cfg.baseRisk + daysWaiting * 0.4) * expulMul * 10) / 10);
  const slaDeadline = new Date(new Date(createdAt).getTime() + cfg.slaDays * 86_400_000);
  const slaHoursLeft = Math.round((slaDeadline.getTime() - Date.now()) / 3_600_000);
  return {
    id, src, title, submitter, faculty, group,
    daysWaiting, slaHoursLeft, slaTargetDays: cfg.slaDays,
    riskScore, rawStatus, norm: toNorm(rawStatus),
    createdAt, reviewNotes, raw,
  };
}
