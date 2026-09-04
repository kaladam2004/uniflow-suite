import {
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Users2,
  GraduationCap,
  Presentation,
  Wand2,
  ShieldAlert,
  ClipboardEdit,
  ClipboardCheck,
  History,
  BookOpen,
  BriefcaseBusiness,
  Download,
  BarChart3,
  Settings as SettingsIcon,
  ListChecks,
  type LucideIcon,
} from "lucide-react";

export interface AIScheduleNavItem {
  to: string;
  label: string;
  labelRu: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: number;
  badgeTone?: "rose" | "amber" | "blue";
}

export interface AIScheduleNavGroup {
  name: string;
  nameRu: string;
  items: AIScheduleNavItem[];
}

export const AI_SCHEDULE_NAV: AIScheduleNavGroup[] = [
  {
    name: "Ҷадвали дарсӣ",
    nameRu: "Расписание занятий",
    items: [
      { to: "/vice-dean/ai-schedule", label: "Ҷадвали умумӣ", labelRu: "Общее расписание", icon: CalendarDays, end: true },
      { to: "/vice-dean/ai-schedule/week", label: "Намоиши ҳафта", labelRu: "Вид недели", icon: CalendarRange },
      { to: "/vice-dean/ai-schedule/day", label: "Намоиши рӯз", labelRu: "Вид дня", icon: CalendarClock },
      { to: "/vice-dean/ai-schedule/by-group", label: "Намоиши гурӯҳҳо", labelRu: "По группам", icon: Users2 },
      { to: "/vice-dean/ai-schedule/by-teacher", label: "Намоиши омӯзгорон", labelRu: "По преподавателям", icon: GraduationCap },
      { to: "/vice-dean/ai-schedule/by-room", label: "Намоиши аудиторияҳо", labelRu: "По аудиториям", icon: Presentation },
    ],
  },
  {
    name: "Идоракунӣ",
    nameRu: "Управление",
    items: [
      { to: "/vice-dean/ai-schedule/generator", label: "Schedule Generator", labelRu: "Генератор расписания", icon: Wand2 },
      { to: "/vice-dean/ai-schedule/conflicts", label: "Conflict Center", labelRu: "Центр конфликтов", icon: ShieldAlert, badge: 8, badgeTone: "rose" },
      { to: "/vice-dean/ai-schedule/change-requests", label: "Талаботи ислоҳот", labelRu: "Запросы на изменение", icon: ClipboardEdit, badge: 3, badgeTone: "amber" },
      { to: "/vice-dean/ai-schedule/approvals", label: "Тасдиқ ва мувофиқа", labelRu: "Согласование", icon: ClipboardCheck, badge: 5, badgeTone: "blue" },
      { to: "/vice-dean/ai-schedule/history", label: "Таърихи тағйирот", labelRu: "История изменений", icon: History },
    ],
  },
  {
    name: "Маълумоти асосӣ",
    nameRu: "Основные данные",
    items: [
      { to: "/vice-dean/ai-schedule/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: Users2 },
      { to: "/vice-dean/ai-schedule/teachers", label: "Омӯзгорон", labelRu: "Преподаватели", icon: GraduationCap },
      { to: "/vice-dean/ai-schedule/subjects", label: "Фанҳо", labelRu: "Дисциплины", icon: BookOpen },
      { to: "/vice-dean/ai-schedule/classrooms", label: "Аудиторияҳо", labelRu: "Аудитории", icon: Presentation },
      { to: "/vice-dean/ai-schedule/teacher-load", label: "Сарбории омӯзгорон", labelRu: "Нагрузка преподавателей", icon: BriefcaseBusiness },
    ],
  },
  {
    name: "Ҳисобот ва экспорт",
    nameRu: "Отчёты и экспорт",
    items: [
      { to: "/vice-dean/ai-schedule/export", label: "Экспорт / Чоп", labelRu: "Экспорт / Печать", icon: Download },
      { to: "/vice-dean/ai-schedule/reports", label: "Ҳисоботҳо", labelRu: "Отчёты", icon: BarChart3 },
    ],
  },
  {
    name: "Танзимот",
    nameRu: "Настройки",
    items: [
      { to: "/vice-dean/ai-schedule/settings", label: "Танзимоти ҷадвал", labelRu: "Настройки расписания", icon: SettingsIcon },
      { to: "/vice-dean/ai-schedule/rules", label: "Қоидаҳо ва маҳдудиятҳо", labelRu: "Правила и ограничения", icon: ListChecks },
    ],
  },
];

export const AI_SCHEDULE_FLAT_ITEMS: AIScheduleNavItem[] = AI_SCHEDULE_NAV.flatMap((g) => g.items);
