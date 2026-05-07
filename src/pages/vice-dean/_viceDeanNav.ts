import {
  LayoutDashboard,
  ClipboardCheck,
  Users2,
  GraduationCap,
  CalendarCheck,
  TrendingUp,
  AlertTriangle,
  Receipt,
  ClipboardList,
  Megaphone,
  CalendarDays,
  FileText,
  Inbox,
  Wand2,
  ShieldAlert,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const VICE_DEAN_NAV: SmartSidebarItem[] = [
  { to: "/vice-dean", label: "Панели муовин", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/vice-dean/schedule", label: "Ҷадвали дарсӣ", icon: CalendarDays, group: "Ҷадвал" },
  { to: "/vice-dean/ai-schedule", label: "AI Генератори ҷадвал", icon: Wand2, group: "Ҷадвал" },
  { to: "/vice-dean/calendar", label: "Тақвими таълим", icon: CalendarDays, group: "Ҷадвал" },
  { to: "/vice-dean/curriculum", label: "Нақшаи таълимӣ", icon: ClipboardList, group: "Ҷадвал" },
  { to: "/vice-dean/exams", label: "Ҷадвали имтиҳонҳо", icon: GraduationCap, group: "Ҷадвал" },

  { to: "/vice-dean/groups", label: "Гурӯҳҳо", icon: Users2, group: "Донишҷӯён" },
  { to: "/vice-dean/students", label: "Донишҷӯён", icon: GraduationCap, group: "Донишҷӯён" },
  { to: "/vice-dean/attendance", label: "Иштирок", icon: CalendarCheck, group: "Донишҷӯён" },
  { to: "/vice-dean/at-risk", label: "Донишҷӯёни хатарнок", icon: AlertTriangle, group: "Донишҷӯён" },
  { to: "/vice-dean/blocked", label: "Блокшудагон", icon: ShieldAlert, group: "Донишҷӯён" },
  { to: "/vice-dean/performance", label: "Натиҷаҳои таҳсил", icon: TrendingUp, group: "Донишҷӯён" },

  { to: "/vice-dean/approvals", label: "Тасдиқи шартномаҳо", icon: Inbox, group: "Тасдиқҳо" },
  { to: "/vice-dean/contracts", label: "Шартномаҳо", icon: Receipt, group: "Тасдиқҳо" },
  { to: "/vice-dean/approval-history", label: "Таърихи тасдиқҳо", icon: ClipboardCheck, group: "Тасдиқҳо" },

  { to: "/vice-dean/announcements", label: "Эълонҳо", icon: Megaphone, group: "Иловагӣ" },
  { to: "/vice-dean/reports", label: "Гузоришҳо", icon: FileText, group: "Иловагӣ" },
];
