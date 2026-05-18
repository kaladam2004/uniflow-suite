import {
  LayoutDashboard, Users, ClipboardCheck,
  CalendarDays, ScrollText, BookOpen, GraduationCap, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const CURATOR_NAV: SmartSidebarItem[] = [
  { to: "/curator",             label: "Панели куратор",     labelRu: "Панель куратора",    icon: LayoutDashboard, end: true },
  { to: "/curator/students",    label: "Донишҷӯёни ман",     labelRu: "Мои студенты",       icon: Users },
  { to: "/curator/attendance",  label: "Иштирок",            labelRu: "Посещаемость",        icon: ClipboardCheck },
  { to: "/curator/schedule",    label: "Ҷадвали гурӯҳ",      labelRu: "Расписание группы",  icon: CalendarDays },
  { to: "/curator/homework",    label: "Вазифаҳои хонагӣ",   labelRu: "Домашние задания",   icon: BookOpen },
  { to: "/curator/journal",     label: "Журнали электронӣ",  labelRu: "Электронный журнал", icon: ScrollText },
  { to: "/curator/performance", label: "Натиҷаҳо",           labelRu: "Результаты",          icon: GraduationCap },
  { to: "/curator/profile",     label: "Профили ман",        labelRu: "Мой профиль",         icon: User },
];
