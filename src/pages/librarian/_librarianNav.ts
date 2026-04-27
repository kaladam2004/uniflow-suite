import {
  LayoutDashboard, BookMarked, BookOpen, Users, ClipboardList,
  Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const LIBRARIAN_NAV: SmartSidebarItem[] = [
  { to: "/librarian", label: "Панели китобхона", icon: LayoutDashboard, end: true },
  { to: "/librarian/catalog", label: "Каталоги китобҳо", icon: BookMarked },
  { to: "/librarian/loans", label: "Қарзҳо", icon: BookOpen },
  { to: "/librarian/readers", label: "Хонандагон", icon: Users },
  { to: "/librarian/reports", label: "Гузоришҳо", icon: ClipboardList },
  { to: "/librarian/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/librarian/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/librarian/profile", label: "Профил", icon: User },
];
