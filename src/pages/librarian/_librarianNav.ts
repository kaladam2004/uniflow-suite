import {
  LayoutDashboard, BookMarked, Inbox, Users, BarChart3,
  Megaphone, Bell, User, BookOpen,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const LIBRARIAN_NAV: SmartSidebarItem[] = [
  { to: "/librarian", label: "Панели китобхона", labelRu: "Панель библиотеки", icon: LayoutDashboard, end: true },
  { to: "/librarian/catalog", label: "Каталоги китобҳо", labelRu: "Каталог книг", icon: BookMarked },
  { to: "/librarian/books", label: "Китобҳои AI", labelRu: "AI-книги", icon: BookOpen },
  { to: "/librarian/submissions", label: "Фиристодаҳо", labelRu: "Поступления", icon: Inbox },
  { to: "/librarian/readers", label: "Хонандагон", labelRu: "Читатели", icon: Users },
  { to: "/librarian/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: BarChart3 },
  { to: "/librarian/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/librarian/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
  { to: "/librarian/profile", label: "Профил", labelRu: "Профиль", icon: User },
];
