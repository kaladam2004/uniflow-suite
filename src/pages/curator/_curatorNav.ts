import {
  LayoutDashboard, Users, ClipboardCheck, AlertTriangle, FileCheck, TrendingUp,
  CalendarDays, ScrollText, Megaphone, BookOpen, GraduationCap,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const CURATOR_NAV: SmartSidebarItem[] = [
  { to: "/curator", label: "Панели куратор", icon: LayoutDashboard, end: true },
  { to: "/curator/students", label: "Донишҷӯёни ман", icon: Users },
  { to: "/curator/attendance", label: "Иштирок", icon: ClipboardCheck },
  { to: "/curator/nb", label: "НБ (ғоибӣ)", icon: AlertTriangle },
  { to: "/curator/contracts", label: "Шартномаҳо", icon: FileCheck },
  { to: "/curator/risk", label: "Хавфҳо", icon: TrendingUp },
  { to: "/curator/performance", label: "Натиҷаҳо", icon: GraduationCap },
  { to: "/curator/schedule", label: "Ҷадвали гурӯҳ", icon: CalendarDays },
  { to: "/curator/homework", label: "Вазифаҳои хонагӣ", icon: BookOpen },
  { to: "/curator/journal", label: "Журнал", icon: ScrollText },
  { to: "/curator/announcements", label: "Эълонҳо", icon: Megaphone },
];
