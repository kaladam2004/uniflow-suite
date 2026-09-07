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
  { to: "/teacher", label: "Панели омӯзгор", labelRu: "Панель преподавателя", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/teacher/schedule", label: "Ҷадвали ман", labelRu: "Моё расписание", icon: CalendarDays, group: "Дарсҳо", groupRu: "Занятия" },
  { to: "/teacher/groups", label: "Гурӯҳҳои ман", labelRu: "Мои группы", icon: Users, group: "Дарсҳо", groupRu: "Занятия" },
  { to: "/teacher/journal", label: "Журнали электронӣ", labelRu: "Электронный журнал", icon: BookOpen, group: "Дарсҳо", groupRu: "Занятия" },
  { to: "/teacher/syllabus", label: "Силлабусҳои ман", labelRu: "Мои силлабусы", icon: ScrollText, group: "Дарсҳо", groupRu: "Занятия" },
  { to: "/teacher/homework", label: "Вазифаҳои хонагӣ", labelRu: "Домашние задания", icon: ClipboardList, group: "Дарсҳо", groupRu: "Занятия" },

  { to: "/teacher/ratings", label: "Рейтингҳо (R1/R2)", labelRu: "Рейтинги (R1/R2)", icon: Star, group: "Баҳогузорӣ", groupRu: "Оценивание" },
  { to: "/teacher/exams", label: "Имтиҳонҳо", labelRu: "Экзамены", icon: Award, group: "Баҳогузорӣ", groupRu: "Оценивание" },
  { to: "/teacher/results", label: "Натиҷаҳо", labelRu: "Результаты", icon: GraduationCap, group: "Баҳогузорӣ", groupRu: "Оценивание" },
  { to: "/teacher/quizzes", label: "AI Тестсоз", labelRu: "AI Тест-конструктор", icon: Sparkles, group: "Баҳогузорӣ", groupRu: "Оценивание" },

  { to: "/teacher/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: FileText, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/teacher/library", label: "Ирсоли китоб", labelRu: "Загрузить книгу", icon: Library, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/teacher/library/catalog", label: "Китобхонаи электронӣ", labelRu: "Электронная библиотека", icon: Library, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/teacher/library/chat", label: "AI Китобхона", labelRu: "AI Библиотека", icon: Library, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/teacher/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone, group: "Иловагӣ", groupRu: "Дополнительно" },
];
