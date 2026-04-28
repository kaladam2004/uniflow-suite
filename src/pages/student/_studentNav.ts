import {
  LayoutDashboard, BookOpen, CalendarDays, ScrollText, GanttChartSquare,
  Award, TrendingUp, FileCheck, BookMarked, Home, FileText, Sparkles,
  User, Bell, Megaphone, MessageSquare, Trophy,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const STUDENT_NAV: SmartSidebarItem[] = [
  { to: "/student", label: "Кабинет", icon: LayoutDashboard, end: true },
  { to: "/student/courses", label: "Курсҳои ман", icon: BookOpen },
  { to: "/student/schedule", label: "Ҷадвали дарсҳо", icon: CalendarDays },
  { to: "/student/journal", label: "Журнал", icon: ScrollText },
  { to: "/student/homework", label: "Вазифаҳо", icon: FileText },
  { to: "/student/exams", label: "Имтиҳонҳо", icon: GanttChartSquare },
  { to: "/student/results", label: "Натиҷаҳо", icon: Award },
  { to: "/student/ratings", label: "Рейтинг", icon: TrendingUp },
  { to: "/student/quizzes", label: "AI Тестҳо", icon: Sparkles },
  { to: "/student/transcript", label: "Транскрипт", icon: ScrollText },
  { to: "/student/contracts", label: "Шартнома", icon: FileCheck },
  { to: "/student/library", label: "Китобхона", icon: BookMarked },
  { to: "/student/dormitory", label: "Хобгоҳ", icon: Home },
  { to: "/student/forum", label: "Форум", icon: MessageSquare },
  { to: "/student/badges", label: "Бадҷҳо", icon: Trophy },
  { to: "/student/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/student/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/student/profile", label: "Профили ман", icon: User },
];
