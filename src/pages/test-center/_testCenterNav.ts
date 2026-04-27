import {
  LayoutDashboard, Sparkles, FileText, Users, BarChart3, ClipboardList,
  Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const TEST_CENTER_NAV: SmartSidebarItem[] = [
  { to: "/test-center", label: "Маркази тестҳо", icon: LayoutDashboard, end: true },
  { to: "/test-center/quizzes", label: "Базаи тестҳо", icon: FileText },
  { to: "/test-center/ai-builder", label: "AI Quiz Builder", icon: Sparkles },
  { to: "/test-center/sessions", label: "Сесияҳо", icon: ClipboardList },
  { to: "/test-center/students", label: "Иштирокчиён", icon: Users },
  { to: "/test-center/analytics", label: "Таҳлилҳо", icon: BarChart3 },
  { to: "/test-center/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/test-center/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/test-center/profile", label: "Профил", icon: User },
];
