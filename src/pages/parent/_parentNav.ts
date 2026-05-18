import {
  LayoutDashboard, Users, GraduationCap, CalendarDays, FileCheck,
  TrendingUp, ScrollText, Bell, Megaphone, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const PARENT_NAV: SmartSidebarItem[] = [
  { to: "/parent", label: "Панели волидайн", labelRu: "Панель родителя", icon: LayoutDashboard, end: true },
  { to: "/parent/children", label: "Фарзандони ман", labelRu: "Мои дети", icon: Users },
  { to: "/parent/performance", label: "Натиҷаҳо", labelRu: "Результаты", icon: GraduationCap },
  { to: "/parent/attendance", label: "Иштирок", labelRu: "Посещаемость", icon: TrendingUp },
  { to: "/parent/schedule", label: "Ҷадвали дарсҳо", labelRu: "Расписание", icon: CalendarDays },
  { to: "/parent/contracts", label: "Шартнома", labelRu: "Договор", icon: FileCheck },
  { to: "/parent/transcript", label: "Транскрипт", labelRu: "Транскрипт", icon: ScrollText },
  { to: "/parent/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/parent/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
  { to: "/parent/profile", label: "Профили ман", labelRu: "Мой профиль", icon: User },
];
