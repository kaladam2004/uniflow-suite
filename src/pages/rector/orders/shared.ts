import type { ElementType } from "react";
import {
  UserX, Calendar, RotateCcw, ArrowRightLeft, Award, HelpCircle, LogIn,
} from "lucide-react";

/* ── Ҳамон номгузорӣ бо enum-ҳои воқеии зинда (order_type, order_status) ── */
export const ORDER_TYPE_META: Record<string, { label: string; icon: ElementType; color: string; bg: string }> = {
  enroll:         { label: "Қабул",             icon: LogIn,          color: "hsl(160 84% 30%)", bg: "hsl(160 84% 39% / 0.1)" },
  expel:          { label: "Хориҷкунӣ",         icon: UserX,          color: "hsl(0 84% 48%)",   bg: "hsl(0 84% 60% / 0.1)"   },
  academic_leave: { label: "Рухсатии академӣ",  icon: Calendar,       color: "hsl(38 92% 40%)",  bg: "hsl(38 92% 50% / 0.1)"  },
  reinstate:      { label: "Барқарорсозӣ",      icon: RotateCcw,      color: "hsl(200 76% 44%)", bg: "hsl(200 84% 54% / 0.1)" },
  transfer:       { label: "Интиқол",            icon: ArrowRightLeft, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.1)" },
  graduate:       { label: "Хатм",               icon: Award,          color: "hsl(243 70% 52%)", bg: "hsl(243 75% 59% / 0.1)" },
  other:          { label: "Дигар",              icon: HelpCircle,     color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};
export const STATUS_META: Record<string, { label: string; tone: "good" | "warning" | "critical" | "neutral" }> = {
  draft:    { label: "Лоиҳа — дар интизор",   tone: "warning"  },
  issued:   { label: "Тасдиқшуда",            tone: "neutral"  },
  executed: { label: "Иҷрошуда",              tone: "good"     },
  archived: { label: "Бойгонӣ / бекор",       tone: "critical" },
};
export const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  good:     { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)"   },
  neutral:  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
};
export const AGING_WARN = 7, AGING_CRITICAL = 14;
export const PRIMARY = "hsl(243 75% 59%)";
export const UNIVERSITY_NAME = "SMART UMS";

export interface OrderRow {
  id: string; order_number: string | null; order_type: string; status: string;
  order_date: string | null; effective_date: string | null; reason: string | null; notes: string | null;
  created_at: string; updated_at: string; issued_at: string | null; created_by: string | null; issued_by: string | null;
  file_url: string | null; student_id: string;
}
export interface StudentLite { id: string; user_id: string; student_id_number: string; group_id: string; faculty_id: string; profile: { first_name: string | null; last_name: string | null; avatar_url?: string | null } | null }
export interface FacultyLite { id: string; name_tg: string }
export interface GroupLite { id: string; name: string; faculty_id: string }
export interface ProfileLite { user_id: string; first_name: string | null; last_name: string | null }

export function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.max(0, Math.round((Date.now() - new Date(dateStr).getTime()) / (24 * 3600 * 1000)));
}
export function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tg-TJ", { day: "2-digit", month: "short", year: "numeric" });
}
export function fmtDateLong(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tg-TJ", { day: "2-digit", month: "long", year: "numeric" });
}
export function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export const MONTH_LABEL = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];

/* ── Матни расмии фармон — сабки воқеии ҳуҷҷати идорӣ, аз рӯи намуд ── */
export function buildOrderText(o: {
  order_type: string; reason: string | null; effective_date: string | null; order_date: string | null;
}, studentName: string, idNumber: string, groupName: string, facultyName: string): { title: string; points: string[] } {
  const eff = fmtDateLong(o.effective_date ?? o.order_date);
  const reason = o.reason?.trim() || "аризаи дахлдор";
  switch (o.order_type) {
    case "enroll":
      return {
        title: `Дар бораи қабули ${studentName} ба ҳайати донишҷӯён`,
        points: [
          `${studentName}, рақами донишҷӯӣ ${idNumber}, ба гурӯҳи ${groupName}-и факултети «${facultyName}» ҳамчун донишҷӯ қабул карда шавад.`,
          `Асос: ${reason}.`,
          `Фармони мазкур аз санаи ${eff} эътибори ҳуқуқӣ пайдо мекунад.`,
        ],
      };
    case "expel":
      return {
        title: `Дар бораи хориҷ намудани ${studentName} аз ҳайати донишҷӯён`,
        points: [
          `${studentName}, рақами донишҷӯӣ ${idNumber}, донишҷӯи гурӯҳи ${groupName}-и факултети «${facultyName}», аз ҳайати донишҷӯёни донишгоҳ хориҷ карда шавад.`,
          `Асос: ${reason}.`,
          `Фармони мазкур аз санаи ${eff} эътибори ҳуқуқӣ пайдо мекунад.`,
        ],
      };
    case "academic_leave":
      return {
        title: `Дар бораи додани рухсатии академӣ ба ${studentName}`,
        points: [
          `Ба ${studentName}, рақами донишҷӯӣ ${idNumber}, донишҷӯи гурӯҳи ${groupName}-и факултети «${facultyName}», рухсатии академӣ дода шавад.`,
          `Асос: ${reason}.`,
          `Мӯҳлати рухсатӣ аз санаи ${eff} оғоз меёбад.`,
        ],
      };
    case "reinstate":
      return {
        title: `Дар бораи барқарор намудани ${studentName} дар ҳайати донишҷӯён`,
        points: [
          `${studentName}, рақами донишҷӯӣ ${idNumber}, дар ҳайати донишҷӯёни гурӯҳи ${groupName}-и факултети «${facultyName}» барқарор карда шавад.`,
          `Асос: ${reason}.`,
          `Фармони мазкур аз санаи ${eff} эътибори ҳуқуқӣ пайдо мекунад.`,
        ],
      };
    case "transfer":
      return {
        title: `Дар бораи интиқоли ${studentName}`,
        points: [
          `${studentName}, рақами донишҷӯӣ ${idNumber}, донишҷӯи гурӯҳи ${groupName}-и факултети «${facultyName}», интиқол дода шавад.`,
          `Асос: ${reason}.`,
          `Фармони мазкур аз санаи ${eff} эътибори ҳуқуқӣ пайдо мекунад.`,
        ],
      };
    case "graduate":
      return {
        title: `Дар бораи хатми ${studentName}`,
        points: [
          `${studentName}, рақами донишҷӯӣ ${idNumber}, донишҷӯи гурӯҳи ${groupName}-и факултети «${facultyName}», ҳамчун хатмкардаи донишгоҳ эълон карда шавад.`,
          `Асос: ${reason}.`,
          `Санаи хатм: ${eff}.`,
        ],
      };
    default:
      return {
        title: `Дар бораи ${studentName}`,
        points: [
          `Нисбати ${studentName}, рақами донишҷӯӣ ${idNumber}, донишҷӯи гурӯҳи ${groupName}-и факултети «${facultyName}», амали дахлдор татбиқ карда шавад.`,
          `Асос: ${reason}.`,
          `Фармони мазкур аз санаи ${eff} эътибори ҳуқуқӣ пайдо мекунад.`,
        ],
      };
  }
}
