import {
  LayoutDashboard, Sparkles, FileText, Users, BarChart3, ClipboardList,
  Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const TEST_CENTER_NAV: SmartSidebarItem[] = [
  { to: "/test-center", label: "Маркази тестҳо", labelRu: "Тест-центр", icon: LayoutDashboard, end: true },
  { to: "/test-center/quizzes", label: "Базаи тестҳо", labelRu: "База тестов", icon: FileText },
  { to: "/test-center/ai-builder", label: "AI Quiz Builder", labelRu: "AI Конструктор тестов", icon: Sparkles },
  { to: "/test-center/sessions", label: "Сесияҳо", labelRu: "Сессии", icon: ClipboardList },
  { to: "/test-center/students", label: "Иштирокчиён", labelRu: "Участники", icon: Users },
  { to: "/test-center/analytics", label: "Таҳлилҳо", labelRu: "Аналитика", icon: BarChart3 },
  { to: "/test-center/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/test-center/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
  { to: "/test-center/profile", label: "Профил", labelRu: "Профиль", icon: User },
];
