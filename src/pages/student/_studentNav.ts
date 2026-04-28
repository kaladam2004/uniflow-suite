import {
  LayoutDashboard, BookOpen, CalendarDays, ScrollText, GanttChartSquare,
  Award, TrendingUp, FileCheck, BookMarked, Home, FileText, Sparkles,
  User, Bell, Megaphone, MessageSquare, Trophy,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const STUDENT_NAV: SmartSidebarItem[] = [
  { to: "/student", label: "Кабинет", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/student/courses", label: "Курсҳои ман", icon: BookOpen, group: "Таҳсил" },
  { to: "/student/schedule", label: "Ҷадвали дарсҳо", icon: CalendarDays, group: "Таҳсил" },
  { to: "/student/journal", label: "Журнал", icon: ScrollText, group: "Таҳсил" },
  { to: "/student/homework", label: "Вазифаҳо", icon: FileText, group: "Таҳсил" },

  { to: "/student/exams", label: "Имтиҳонҳо", icon: GanttChartSquare, group: "Натиҷаҳо" },
  { to: "/student/results", label: "Натиҷаҳо", icon: Award, group: "Натиҷаҳо" },
  { to: "/student/ratings", label: "Рейтинг", icon: TrendingUp, group: "Натиҷаҳо" },
  { to: "/student/quizzes", label: "AI Тестҳо", icon: Sparkles, group: "Натиҷаҳо" },
  { to: "/student/transcript", label: "Транскрипт", icon: ScrollText, group: "Натиҷаҳо" },

  { to: "/student/contracts", label: "Шартнома", icon: FileCheck, group: "Хидматҳо" },
  { to: "/student/library", label: "Китобхона", icon: BookMarked, group: "Хидматҳо" },
  { to: "/student/dormitory", label: "Хобгоҳ", icon: Home, group: "Хидматҳо" },

  { to: "/student/forum", label: "Форум", icon: MessageSquare, group: "Иҷтимоӣ" },
  { to: "/student/badges", label: "Бадҷҳо", icon: Trophy, group: "Иҷтимоӣ" },
  { to: "/student/announcements", label: "Эълонҳо", icon: Megaphone, group: "Иҷтимоӣ" },

  { to: "/student/notifications", label: "Огоҳиҳо", icon: Bell, group: "Шахсӣ" },
  { to: "/student/profile", label: "Профили ман", icon: User, group: "Шахсӣ" },
];
