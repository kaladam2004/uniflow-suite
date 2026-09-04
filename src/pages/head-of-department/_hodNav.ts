import {
  LayoutDashboard,
  Users,
  Briefcase,
  ScrollText,
  BookOpen,
  ClipboardList,
  Award,
  TrendingUp,
  CalendarDays,
  FileText,
  Megaphone,
  NotebookPen,
  Users2,
  GraduationCap,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const HOD_NAV: SmartSidebarItem[] = [
  { to: "/hod", label: "Панели кафедра", labelRu: "Панель кафедры", icon: LayoutDashboard, end: true },
  { to: "/hod/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: Users2, group: "Сохтор", groupRu: "Структура" },
  { to: "/hod/students", label: "Донишҷӯён", labelRu: "Студенты", icon: GraduationCap, group: "Сохтор", groupRu: "Структура" },
  { to: "/hod/teachers", label: "Омӯзгорон", labelRu: "Преподаватели", icon: Users },
  { to: "/hod/loads", label: "Сарбор", labelRu: "Нагрузки", icon: Briefcase },
  { to: "/hod/syllabi", label: "Силлабусҳо", labelRu: "Силлабусы", icon: ScrollText },
  { to: "/hod/subjects", label: "Фанҳои кафедра", labelRu: "Дисциплины кафедры", icon: BookOpen },
  { to: "/hod/curriculum", label: "Нақшаи таълимӣ", labelRu: "Учебный план", icon: ClipboardList },
  { to: "/hod/performance", label: "Натиҷаҳои омӯзгорон", labelRu: "Результаты преподавателей", icon: TrendingUp },
  { to: "/hod/exams", label: "Имтиҳонҳо", labelRu: "Экзамены", icon: Award },
  { to: "/hod/journals", label: "Журналҳо", labelRu: "Журналы", icon: NotebookPen },
  { to: "/hod/schedule", label: "Ҷадвали кафедра", labelRu: "Расписание кафедры", icon: CalendarDays },
  { to: "/hod/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: FileText },
  { to: "/hod/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
];
