import {
  LayoutDashboard,
  Building2,
  Users2,
  GraduationCap,
  BookOpen,
  ClipboardList,
  Award,
  TrendingUp,
  Receipt,
  Megaphone,
  ClipboardCheck,
  CalendarDays,
  FileText,
  ScrollText,
  ShieldAlert,
  UserCheck,
  CalendarCheck,
  Sparkles,
  Presentation,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const DEAN_NAV: SmartSidebarItem[] = [
  { to: "/dean", label: "Панели декан", labelRu: "Панель декана", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/dean/departments", label: "Кафедраҳо", labelRu: "Кафедры", icon: Building2, group: "Сохтор", groupRu: "Структура" },
  { to: "/dean/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: Users2, group: "Сохтор", groupRu: "Структура" },
  { to: "/dean/students", label: "Донишҷӯён", labelRu: "Студенты", icon: GraduationCap, group: "Сохтор", groupRu: "Структура" },
  { to: "/dean/classrooms", label: "Аудиторияҳо", labelRu: "Аудитории", icon: Presentation, group: "Сохтор", groupRu: "Структура" },
  { to: "/dean/teachers", label: "Кадрҳои факултет", labelRu: "Кадры факультета", icon: BookOpen, group: "Сохтор", groupRu: "Структура" },
  { to: "/dean/curators", label: "Кураторҳо", labelRu: "Кураторы", icon: UserCheck, group: "Сохтор", groupRu: "Структура" },

  { to: "/dean/subjects", label: "Фанҳо", labelRu: "Дисциплины", icon: BookOpen, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/syllabus", label: "Силлабусҳо", labelRu: "Силлабусы", icon: FileText, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/schedule", label: "Ҷадвали дарсӣ", labelRu: "Расписание", icon: CalendarDays, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/curriculum", label: "Нақшаи таълимӣ", labelRu: "Учебный план", icon: ClipboardList, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/calendar", label: "Тақвими таълим", labelRu: "Учебный календарь", icon: CalendarDays, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/exams", label: "Имтиҳоноти факултет", labelRu: "Экзамены факультета", icon: Award, group: "Таълим", groupRu: "Учёба" },
  { to: "/dean/rating-periods", label: "Давраҳои рейтинг", labelRu: "Рейтинговые периоды", icon: ClipboardCheck, group: "Таълим", groupRu: "Учёба" },

  { to: "/dean/journal", label: "Журнал", labelRu: "Журнал", icon: ScrollText, group: "Назорат", groupRu: "Контроль" },
  { to: "/dean/results", label: "Натиҷаҳо", labelRu: "Результаты", icon: Award, group: "Назорат", groupRu: "Контроль" },
  { to: "/dean/performance", label: "Натиҷаҳо ва GPA", labelRu: "Результаты и GPA", icon: TrendingUp, group: "Назорат", groupRu: "Контроль" },
  { to: "/dean/attendance", label: "Иштироки донишҷӯён", labelRu: "Посещаемость", icon: CalendarCheck, group: "Назорат", groupRu: "Контроль" },
  { to: "/dean/blocked", label: "Донишҷӯёни дар хатар", labelRu: "Студенты в риске", icon: ShieldAlert, group: "Назорат", groupRu: "Контроль" },

  { to: "/dean/contracts", label: "Шартномаҳо", labelRu: "Договоры", icon: Receipt, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/dean/orders", label: "Фармонҳои донишҷӯён", labelRu: "Приказы о студентах", icon: ScrollText, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/dean/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/dean/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: FileText, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
];
