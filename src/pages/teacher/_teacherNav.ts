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
  { to: "/teacher", label: "Панели омӯзгор", icon: LayoutDashboard, end: true },
  { to: "/teacher/schedule", label: "Ҷадвали ман", icon: CalendarDays },
  { to: "/teacher/groups", label: "Гурӯҳҳои ман", icon: Users },
  { to: "/teacher/journal", label: "Журнали электронӣ", icon: BookOpen },
  { to: "/teacher/syllabus", label: "Силлабусҳои ман", icon: ScrollText },
  { to: "/teacher/homework", label: "Вазифаҳои хонагӣ", icon: ClipboardList },
  { to: "/teacher/ratings", label: "Рейтингҳо (R1/R2)", icon: Star },
  { to: "/teacher/exams", label: "Имтиҳонҳо", icon: Award },
  { to: "/teacher/results", label: "Натиҷаҳо", icon: GraduationCap },
  { to: "/teacher/quizzes", label: "AI Тестсоз", icon: Sparkles },
  { to: "/teacher/reports", label: "Гузоришҳо", icon: FileText },
  { to: "/teacher/library", label: "Ирсоли китоб", icon: Library },
  { to: "/teacher/announcements", label: "Эълонҳо", icon: Megaphone },
];
