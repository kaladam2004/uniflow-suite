import {
  LayoutDashboard, BookOpen, CalendarDays, ScrollText, GanttChartSquare,
  Award, TrendingUp, FileCheck, BookMarked, Home, FileText, Sparkles,
  Bell, Megaphone, MessageSquare, Trophy, MessageSquareWarning, UserCircle,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const STUDENT_NAV: SmartSidebarItem[] = [
  { to: "/student", label: "Кабинет", labelRu: "Кабинет", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/student/courses", label: "Курсҳои ман", labelRu: "Мои курсы", icon: BookOpen, group: "Таҳсил", groupRu: "Учёба" },
  { to: "/student/schedule", label: "Ҷадвали дарсҳо", labelRu: "Расписание", icon: CalendarDays, group: "Таҳсил", groupRu: "Учёба" },
  { to: "/student/journal", label: "Журнал", labelRu: "Журнал", icon: ScrollText, group: "Таҳсил", groupRu: "Учёба" },
  { to: "/student/homework", label: "Вазифаҳо", labelRu: "Задания", icon: FileText, group: "Таҳсил", groupRu: "Учёба" },

  { to: "/student/exams", label: "Имтиҳонҳо", labelRu: "Экзамены", icon: GanttChartSquare, group: "Натиҷаҳо", groupRu: "Результаты" },
  { to: "/student/results", label: "Натиҷаҳо", labelRu: "Результаты", icon: Award, group: "Натиҷаҳо", groupRu: "Результаты" },
  { to: "/student/ratings", label: "Рейтинг", labelRu: "Рейтинг", icon: TrendingUp, group: "Натиҷаҳо", groupRu: "Результаты" },
  { to: "/student/quizzes", label: "AI Тестҳо", labelRu: "AI Тесты", icon: Sparkles, group: "Натиҷаҳо", groupRu: "Результаты" },
  { to: "/student/transcript", label: "Транскрипт", labelRu: "Транскрипт", icon: ScrollText, group: "Натиҷаҳо", groupRu: "Результаты" },

  { to: "/student/contracts", label: "Шартнома", labelRu: "Договор", icon: FileCheck, group: "Хидматҳо", groupRu: "Сервисы" },
  { to: "/student/library", label: "Китобхона", labelRu: "Библиотека", icon: BookMarked, group: "Хидматҳо", groupRu: "Сервисы" },
  { to: "/student/library/chat", label: "AI Китобхона", labelRu: "AI Библиотека", icon: Sparkles, group: "Хидматҳо", groupRu: "Сервисы" },
  { to: "/student/dormitory", label: "Хобгоҳ", labelRu: "Общежитие", icon: Home, group: "Хидматҳо", groupRu: "Сервисы" },
  { to: "/student/complaints", label: "Шикоят", labelRu: "Жалоба", icon: MessageSquareWarning, group: "Хидматҳо", groupRu: "Сервисы" },

  { to: "/student/forum", label: "Форум", labelRu: "Форум", icon: MessageSquare, group: "Иҷтимоӣ", groupRu: "Социальное" },
  { to: "/student/badges", label: "Бадҷҳо", labelRu: "Бейджи", icon: Trophy, group: "Иҷтимоӣ", groupRu: "Социальное" },
  { to: "/student/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone, group: "Иҷтимоӣ", groupRu: "Социальное" },

  { to: "/student/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell, group: "Шахсӣ", groupRu: "Личное" },
  { to: "/student/profile", label: "Профили ман", labelRu: "Мой профиль", icon: UserCircle, group: "Шахсӣ", groupRu: "Личное" },
];
