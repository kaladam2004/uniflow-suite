import {
  LayoutDashboard, Home, BedDouble, Users, FileCheck, Receipt,
  Megaphone, Bell, User, Clock,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const DORMITORY_NAV: SmartSidebarItem[] = [
  { to: "/dormitory-manager", label: "Панели хобгоҳ", icon: LayoutDashboard, end: true },
  { to: "/dormitory-manager/buildings", label: "Биноҳо", icon: Home },
  { to: "/dormitory-manager/rooms", label: "Ҳуҷраҳо", icon: BedDouble },
  { to: "/dormitory-manager/residents", label: "Сокинон", icon: Users },
  { to: "/dormitory-manager/applications", label: "Дархостҳо", icon: FileCheck },
  { to: "/dormitory-manager/waiting-list", label: "Рӯйхати интизорӣ", icon: Clock },
  { to: "/dormitory-manager/payments", label: "Пардохтҳо", icon: Receipt },
  { to: "/dormitory-manager/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/dormitory-manager/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/dormitory-manager/profile", label: "Профил", icon: User },
];
