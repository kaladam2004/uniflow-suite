/**
 * buildDocumentContent — форматбандии расмии ҳар намуди ҳуҷҷат ба сатҳи
 * дараҷаи расмияти фармони декретӣ (RectorOrderViewerPage): сарлавҳаи
 * мутамарказ, рақами бақайдгирии воқеӣ, матни рақамгузошташуда (на як
 * порчаи матни озод), имзои воқеӣ (аз рӯи сутунҳои reviewed_by/issued_by/
 * approved_by, на фарзия). Ҳеҷ майдон фабрикашуда нест — агар маълумот
 * набошад, сатр холӣ мемонад ё аз имзо гузашта мешавад.
 *
 * Манбаи ягона барои Rector Document Viewer ва Super Admin Document
 * Viewer — фарқи ягона navBase аст (масалан "/rector" ё "/super-admin").
 */
import type { DocType } from "@/pages/rector/documents/shared";
import { fmtDateLong } from "@/lib/documentDesign";
import { buildOrderText } from "@/pages/rector/orders/shared";

export interface FormalDocumentContent {
  headerWord: string;
  regNumber: string;
  regNumberLabel: string;
  leadTitle: string;
  points: string[];
  extraInfoRows: { label: string; value: string }[];
  bodyNote: string | null;
  signatoryRole: string;
  signatoryName: string | null;
  signatoryPending: boolean;
  preparedBy: string | null;
  decisionAt: string | null;
  navTarget: { label: string; href: string } | null;
}

const fullName = (p: { first_name?: string | null; last_name?: string | null } | null | undefined) =>
  p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || null) : null;

/** Рамзи бақайдгирии воқеӣ аз ID-и воқеии сабт — на рақами сохта. */
const shortRef = (prefix: string, id: string) => `${prefix}-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export function buildDocumentContent(type: DocType, r: Record<string, unknown>, navBase: string): FormalDocumentContent {
  const get = <T,>(k: string): T | undefined => r[k] as T | undefined;

  switch (type) {
    case "order": {
      const student = get<{ id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; faculty: { id: string; name_tg: string } | null; group: { name: string } | null }>("student");
      const name = student?.profile ? `${student.profile.last_name ?? ""} ${student.profile.first_name ?? ""}`.trim() || "—" : "—";
      const groupName = student?.group?.name ?? "—";
      const facultyName = student?.faculty?.name_tg ?? "—";
      const docText = buildOrderText({
        order_type: get<string>("order_type") ?? "other",
        reason: get<string>("reason") ?? null,
        effective_date: get<string>("effective_date") ?? null,
        order_date: get<string>("order_date") ?? null,
      }, name, student?.student_id_number ?? "—", groupName, facultyName);
      const issuer = fullName(get("issuer"));
      const creator = fullName(get("creator"));
      const status = String(r.status ?? "");
      return {
        headerWord: "ФАРМОН",
        regNumber: get<string>("order_number") ?? "б/р",
        regNumberLabel: "№",
        leadTitle: docText.title,
        points: docText.points,
        extraInfoRows: [],
        bodyNote: null,
        signatoryRole: "Регистратор",
        signatoryName: issuer,
        signatoryPending: status === "draft",
        preparedBy: creator,
        decisionAt: get<string>("issued_at") ?? null,
        navTarget: student ? { label: "Профили донишҷӯ", href: `${navBase}/students/${student.id}` } : null,
      };
    }

    case "syllabus": {
      const subject = get<{ name_tg: string; code: string }>("subject");
      const group = get<{ name: string }>("group");
      const tl = get<{ teacher: { first_name: string | null; last_name: string | null } | null }>("teacher_load");
      const teacherName = fullName(tl?.teacher) ?? "—";
      const reviewer = fullName(get("reviewer"));
      const id = get<string>("id") ?? "";
      const status = String(r.status ?? "");
      return {
        headerWord: "СИЛЛАБУС",
        regNumber: shortRef("СИЛ", id),
        regNumberLabel: "Рамзи бақайдгирӣ",
        leadTitle: `Дар бораи тасдиқи силлабуси фани «${subject?.name_tg ?? "—"}»`,
        points: [
          `Силлабуси фани «${subject?.name_tg ?? "—"}» (рамзи фан: ${subject?.code ?? "—"}) барои гурӯҳи ${group?.name ?? "—"} аз ҷониби устод ${teacherName} таҳия ва барои тасдиқ пешниҳод шудааст.`,
          `Санаи пешниҳод: ${fmtDateLong(get<string>("submitted_at"))}.`,
        ],
        extraInfoRows: [],
        bodyNote: get<string>("review_notes") ?? null,
        signatoryRole: "Декан / Муовини декан / Мудири кафедра",
        signatoryName: reviewer,
        signatoryPending: status === "draft" || status === "submitted",
        preparedBy: teacherName !== "—" ? teacherName : null,
        decisionAt: get<string>("reviewed_at") ?? null,
        // Танҳо Super Admin саҳифаи воқеии идоракунии силлабусҳо дорад
        // (/super-admin/syllabus) — Ректор чунин саҳифа надорад, аз ин рӯ
        // барои "/rector" пайванд сохта намешавад (бе фабрикакунии роут).
        navTarget: navBase === "/super-admin" ? { label: "Кушодани худи силлабус", href: `/super-admin/syllabus?open=${id}` } : null,
      };
    }

    case "dorm_application": {
      const student = get<{ id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; faculty: { id: string; name_tg: string } | null }>("student");
      const name = student?.profile ? `${student.profile.last_name ?? ""} ${student.profile.first_name ?? ""}`.trim() || "—" : "—";
      const reviewer = fullName(get("reviewer"));
      const id = get<string>("id") ?? "";
      const status = String(r.status ?? "");
      return {
        headerWord: "АРИЗА",
        regNumber: shortRef("ХОБ", id),
        regNumberLabel: "Рамзи бақайдгирӣ",
        leadTitle: `Дар бораи дархости ${name} барои гирифтани ҷои хобгоҳ`,
        points: [
          `${name}, рақами донишҷӯӣ ${student?.student_id_number ?? "—"}, донишҷӯи факултети «${student?.faculty?.name_tg ?? "—"}», барои гирифтани ҷои хобгоҳ ариза пешниҳод намудааст.`,
          `Санаи дархост: ${fmtDateLong(get<string>("created_at"))}.`,
        ],
        extraInfoRows: [],
        bodyNote: get<string>("reason") ?? null,
        signatoryRole: "Мудири хобгоҳ",
        signatoryName: reviewer,
        signatoryPending: status === "submitted" || status === "under_review",
        preparedBy: null,
        decisionAt: get<string>("reviewed_at") ?? null,
        navTarget: student ? { label: "Профили донишҷӯ", href: `${navBase}/students/${student.id}` } : null,
      };
    }

    case "book_submission": {
      const teacher = fullName(get("teacher"));
      const reviewer = fullName(get("reviewer"));
      const id = get<string>("id") ?? "";
      const status = String(r.status ?? "");
      return {
        headerWord: "ПЕШНИҲОД",
        regNumber: shortRef("КИТ", id),
        regNumberLabel: "Рамзи бақайдгирӣ",
        leadTitle: `Дар бораи пешниҳоди китоби «${get<string>("title") ?? "—"}»`,
        points: [
          `Китоби «${get<string>("title") ?? "—"}» (муаллиф: ${get<string>("author") ?? "—"}) аз ҷониби ${teacher ?? "—"} ба китобхонаи донишгоҳ пешниҳод шудааст.`,
          `Санаи пешниҳод: ${fmtDateLong(get<string>("created_at"))}.`,
        ],
        extraInfoRows: [],
        bodyNote: get<string>("description") ?? null,
        signatoryRole: "Китобдор",
        signatoryName: reviewer,
        signatoryPending: status === "submitted" || status === "under_review",
        preparedBy: teacher,
        decisionAt: get<string>("reviewed_at") ?? null,
        navTarget: null,
      };
    }

    case "curriculum_plan": {
      const faculty = get<{ id: string; name_tg: string }>("faculty");
      const approver = fullName(get("approver"));
      const id = get<string>("id") ?? "";
      const status = String(r.status ?? "");
      return {
        headerWord: "НАҚША",
        regNumber: shortRef("НАҚ", id),
        regNumberLabel: "Рамзи бақайдгирӣ",
        leadTitle: `Дар бораи тасдиқи нақшаи таълимии «${get<string>("name") ?? "—"}»`,
        points: [
          `Нақшаи таълимии «${get<string>("name") ?? "—"}» барои факултети «${faculty?.name_tg ?? "—"}», курси ${get<number>("course") ?? "—"}, соли қабули ${get<number>("admission_year") ?? "—"} таҳия шудааст.`,
          `Ҳамагӣ кредит: ${get<number>("total_credits") ?? "—"}, шакли таҳсил: ${get<string>("study_form") ?? "—"}.`,
          `Барои тасдиқи расмӣ пешниҳод шудааст.`,
        ],
        extraInfoRows: [],
        bodyNote: null,
        signatoryRole: "Ректор",
        signatoryName: approver,
        signatoryPending: status === "draft",
        preparedBy: null,
        decisionAt: get<string>("approved_at") ?? null,
        navTarget: faculty ? { label: "Профили факултет", href: `${navBase}/faculties/${faculty.id}` } : null,
      };
    }

    case "contract": {
      const student = get<{ id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; faculty: { id: string; name_tg: string } | null }>("student");
      const name = student?.profile ? `${student.profile.last_name ?? ""} ${student.profile.first_name ?? ""}`.trim() || "—" : "—";
      const amount = get<number>("amount");
      const status = String(r.status ?? "");
      return {
        headerWord: "ШАРТНОМА",
        regNumber: get<string>("contract_number") ?? "б/р",
        regNumberLabel: "№",
        leadTitle: `Шартномаи таълимӣ бо ${name}`,
        points: [
          `Шартномаи таълимӣ байни ${"SMART UMS"} ва ${name}, рақами донишҷӯӣ ${student?.student_id_number ?? "—"}, донишҷӯи факултети «${student?.faculty?.name_tg ?? "—"}», баста шудааст.`,
          `Маблағи шартнома: ${amount != null ? `${Number(amount).toLocaleString("tg-TJ")} TJS` : "—"}.`,
          `Санаи шартнома: ${fmtDateLong(get<string>("contract_date"))}.`,
        ],
        extraInfoRows: [],
        bodyNote: get<string>("notes") ?? null,
        signatoryRole: "Регистратор / Декан",
        signatoryName: null,
        signatoryPending: status === "not_submitted" || status === "submitted" || status === "pending",
        preparedBy: null,
        decisionAt: null,
        navTarget: student ? { label: "Профили донишҷӯ", href: `${navBase}/students/${student.id}` } : null,
      };
    }

    case "announcement": {
      const author = fullName(get("author"));
      const faculty = get<{ name_tg: string }>("faculty");
      const id = get<string>("id") ?? "";
      const isPublished = String(r.status ?? "") === "published";
      return {
        headerWord: "ЭЪЛОН",
        regNumber: shortRef("ЭЪЛ", id),
        regNumberLabel: "Рамзи бақайдгирӣ",
        leadTitle: get<string>("title") ?? "—",
        points: [
          `Эълони «${get<string>("title") ?? "—"}» аз ҷониби ${author ?? "—"} барои ${faculty?.name_tg ?? "тамоми донишгоҳ"} нашр шудааст.`,
        ],
        extraInfoRows: [],
        bodyNote: get<string>("body") ?? null,
        signatoryRole: "Муаллиф",
        signatoryName: author,
        signatoryPending: !isPublished,
        preparedBy: null,
        decisionAt: get<string>("published_at") ?? null,
        navTarget: null,
      };
    }

    default:
      return {
        headerWord: "ҲУҶҶАТ", regNumber: "—", regNumberLabel: "№", leadTitle: "Ҳуҷҷат",
        points: [], extraInfoRows: [], bodyNote: null, signatoryRole: "—", signatoryName: null,
        signatoryPending: true, preparedBy: null, decisionAt: null, navTarget: null,
      };
  }
}

