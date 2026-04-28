import {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  ClipboardList,
  ScrollText,
  Star,
  Award,
  Users,
  FileText,
  Sparkles,
  Megaphone,
  GraduationCap,
  Library,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const TEACHER_NAV: SmartSidebarItem[] = [
  { to: "/teacher", label: "Панели омӯзгор", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/teacher/schedule", label: "Ҷадвали ман", icon: CalendarDays, group: "Дарсҳо" },
  { to: "/teacher/groups", label: "Гурӯҳҳои ман", icon: Users, group: "Дарсҳо" },
  { to: "/teacher/journal", label: "Журнали электронӣ", icon: BookOpen, group: "Дарсҳо" },
  { to: "/teacher/syllabus", label: "Силлабусҳои ман", icon: ScrollText, group: "Дарсҳо" },
  { to: "/teacher/homework", label: "Вазифаҳои хонагӣ", icon: ClipboardList, group: "Дарсҳо" },

  { to: "/teacher/ratings", label: "Рейтингҳо (R1/R2)", icon: Star, group: "Баҳогузорӣ" },
  { to: "/teacher/exams", label: "Имтиҳонҳо", icon: Award, group: "Баҳогузорӣ" },
  { to: "/teacher/results", label: "Натиҷаҳо", icon: GraduationCap, group: "Баҳогузорӣ" },
  { to: "/teacher/quizzes", label: "AI Тестсоз", icon: Sparkles, group: "Баҳогузорӣ" },

  { to: "/teacher/reports", label: "Гузоришҳо", icon: FileText, group: "Иловагӣ" },
  { to: "/teacher/library", label: "Ирсоли китоб", icon: Library, group: "Иловагӣ" },
  { to: "/teacher/announcements", label: "Эълонҳо", icon: Megaphone, group: "Иловагӣ" },
];
