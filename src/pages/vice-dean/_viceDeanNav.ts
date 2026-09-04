import {
  LayoutDashboard,
  ClipboardCheck,
  Users2,
  GraduationCap,
  CalendarCheck,
  TrendingUp,
  AlertTriangle,
  Receipt,
  ClipboardList,
  Megaphone,
  CalendarDays,
  FileText,
  Inbox,
  Wand2,
  ShieldAlert,
  Building2,
  BookOpen,
  Sparkles,
  ScrollText,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const VICE_DEAN_NAV: SmartSidebarItem[] = [
  { to: "/vice-dean", label: "Панели муовин", labelRu: "Панель зам. декана", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/vice-dean/subjects", label: "Фанҳо", labelRu: "Дисциплины", icon: BookOpen, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/syllabus", label: "Силлабусҳо", labelRu: "Силлабусы", icon: FileText, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/departments", label: "Кафедраҳо", labelRu: "Кафедры", icon: Building2, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/schedule", label: "Ҷадвали дарсӣ", labelRu: "Расписание", icon: CalendarDays, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/ai-schedule", label: "AI Генератори ҷадвал", labelRu: "AI Генератор расписания", icon: Wand2, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/calendar", label: "Тақвими таълим", labelRu: "Учебный календарь", icon: CalendarDays, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/curriculum", label: "Нақшаи таълимӣ", labelRu: "Учебный план", icon: ClipboardList, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/exams", label: "Ҷадвали имтиҳонҳо", labelRu: "Расписание экзаменов", icon: GraduationCap, group: "Ҷадвал", groupRu: "Расписание" },
  { to: "/vice-dean/rating-periods", label: "Давраҳои рейтинг", labelRu: "Рейтинговые периоды", icon: ClipboardCheck, group: "Ҷадвал", groupRu: "Расписание" },

  { to: "/vice-dean/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: Users2, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/vice-dean/students", label: "Донишҷӯён", labelRu: "Студенты", icon: GraduationCap, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/vice-dean/attendance", label: "Иштирок", labelRu: "Посещаемость", icon: CalendarCheck, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/vice-dean/blocked", label: "Донишҷӯёни дар хатар", labelRu: "Студенты в риске", icon: ShieldAlert, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/vice-dean/performance", label: "Натиҷаҳои таҳсил", labelRu: "Успеваемость", icon: TrendingUp, group: "Донишҷӯён", groupRu: "Студенты" },

  { to: "/vice-dean/orders", label: "Фармонҳои донишҷӯён", labelRu: "Приказы о студентах", icon: ScrollText, group: "Тасдиқҳо", groupRu: "Утверждения" },
  { to: "/vice-dean/contracts", label: "Шартномаҳо", labelRu: "Договоры", icon: Receipt, group: "Тасдиқҳо", groupRu: "Утверждения" },

  { to: "/vice-dean/teachers", label: "Кадрҳои факултет", labelRu: "Кадры факультета", icon: BookOpen, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/vice-dean/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: FileText, group: "Иловагӣ", groupRu: "Дополнительно" },
];
