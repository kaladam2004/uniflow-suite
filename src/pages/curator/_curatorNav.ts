import {
  LayoutDashboard, Users, ClipboardCheck,
  CalendarDays, ScrollText, BookOpen, GraduationCap, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const CURATOR_NAV: SmartSidebarItem[] = [
  { to: "/curator",             label: "Панели куратор",     icon: LayoutDashboard, end: true },
  { to: "/curator/students",    label: "Донишҷӯёни ман",     icon: Users },
  { to: "/curator/attendance",  label: "Иштирок",            icon: ClipboardCheck },
  { to: "/curator/schedule",    label: "Ҷадвали гурӯҳ",      icon: CalendarDays },
  { to: "/curator/homework",    label: "Вазифаҳои хонагӣ",   icon: BookOpen },
  { to: "/curator/journal",     label: "Журнали электронӣ",  icon: ScrollText },
  { to: "/curator/performance", label: "Натиҷаҳо",           icon: GraduationCap },
  { to: "/curator/profile",     label: "Профили ман",        icon: User },
];
