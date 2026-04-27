import {
  LayoutDashboard, Users, GraduationCap, CalendarDays, FileCheck,
  TrendingUp, ScrollText, Bell, Megaphone, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const PARENT_NAV: SmartSidebarItem[] = [
  { to: "/parent", label: "Панели волидайн", icon: LayoutDashboard, end: true },
  { to: "/parent/children", label: "Фарзандони ман", icon: Users },
  { to: "/parent/performance", label: "Натиҷаҳо", icon: GraduationCap },
  { to: "/parent/attendance", label: "Иштирок", icon: TrendingUp },
  { to: "/parent/schedule", label: "Ҷадвали дарсҳо", icon: CalendarDays },
  { to: "/parent/contracts", label: "Шартнома", icon: FileCheck },
  { to: "/parent/transcript", label: "Транскрипт", icon: ScrollText },
  { to: "/parent/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/parent/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/parent/profile", label: "Профили ман", icon: User },
];
