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
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const VICE_DEAN_NAV: SmartSidebarItem[] = [
  { to: "/vice-dean", label: "Панели муовин", icon: LayoutDashboard, end: true },
  { to: "/vice-dean/ai-schedule", label: "AI Ҷадвал", icon: CalendarDays },
  { to: "/vice-dean/approvals", label: "Тасдиқи шартномаҳо", icon: Inbox },
  { to: "/vice-dean/contracts", label: "Шартномаҳо", icon: Receipt },
  { to: "/vice-dean/attendance", label: "Иштирок", icon: CalendarCheck },
  { to: "/vice-dean/groups", label: "Гурӯҳҳо", icon: Users2 },
  { to: "/vice-dean/students", label: "Донишҷӯён", icon: GraduationCap },
  { to: "/vice-dean/at-risk", label: "Донишҷӯёни хатарнок", icon: AlertTriangle },
  { to: "/vice-dean/performance", label: "Натиҷаҳои таҳсил", icon: TrendingUp },
  { to: "/vice-dean/curriculum", label: "Нақшаи таълимӣ", icon: ClipboardList },
  { to: "/vice-dean/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/vice-dean/calendar", label: "Тақвими таълим", icon: CalendarDays },
  { to: "/vice-dean/reports", label: "Гузоришҳо", icon: FileText },
  { to: "/vice-dean/approval-history", label: "Таърихи тасдиқҳо", icon: ClipboardCheck },
];
