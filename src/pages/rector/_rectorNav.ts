import {
  LayoutDashboard,
  Building2,
  Users,
  ScrollText,
  ClipboardList,
  CalendarDays,
  Award,
  Megaphone,
  FileText,
  BarChart3,
  Briefcase,
  LineChart,
  Settings,
  Receipt,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const RECTOR_NAV: SmartSidebarItem[] = [
  { to: "/rector", label: "Панели иҷроия", labelRu: "Исполнительная панель", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/rector/faculties",         label: "Факултетҳо",           labelRu: "Факультеты",           icon: Building2,     group: "Назорат", groupRu: "Контроль" },
  { to: "/rector/performance",       label: "Гузоришҳо ва экспорт", labelRu: "Отчёты и экспорт",     icon: BarChart3,     group: "Назорат", groupRu: "Контроль" },
  { to: "/rector/staff",             label: "Кадрҳо",               labelRu: "Кадры",                icon: Users,         group: "Назорат", groupRu: "Контроль" },
  { to: "/rector/results",           label: "Протоколи натиҷаҳо",   labelRu: "Протоколы результатов", icon: ClipboardList, group: "Назорат", groupRu: "Контроль" },
  { to: "/rector/orders",            label: "Фармонҳо",             labelRu: "Приказы",              icon: ScrollText,    group: "Назорат", groupRu: "Контроль" },
  { to: "/rector/contracts",         label: "Шартномаҳо",           labelRu: "Договоры",             icon: Receipt,       group: "Назорат", groupRu: "Контроль" },

  { to: "/rector/curriculum",        label: "Нақшаҳои таълимӣ",    labelRu: "Учебные планы",         icon: ClipboardList, group: "Академӣ", groupRu: "Академический" },
  { to: "/rector/calendar",          label: "Тақвими таълимӣ",     labelRu: "Учебный календарь",     icon: CalendarDays,  group: "Академӣ", groupRu: "Академический" },
  { to: "/rector/exams",             label: "Имтиҳонҳо",            labelRu: "Экзамены",              icon: Award,         group: "Академӣ", groupRu: "Академический" },
  { to: "/rector/rating-periods",    label: "Давраҳои баҳогузорӣ", labelRu: "Рейтинговые периоды",  icon: Briefcase,     group: "Академӣ", groupRu: "Академический" },
  { to: "/rector/transcript",        label: "Транскриптҳо",         labelRu: "Транскрипты",           icon: FileText,      group: "Академӣ", groupRu: "Академический" },

  { to: "/rector/strategic-reports", label: "Гузоришҳои стратегӣ", labelRu: "Стратегические отчёты", icon: LineChart,  group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/rector/announcements",     label: "Эълонҳо",              labelRu: "Объявления",            icon: Megaphone, group: "Иловагӣ", groupRu: "Дополнительно" },
  { to: "/rector/settings",          label: "Танзимот",             labelRu: "Настройки",             icon: Settings,  group: "Иловагӣ", groupRu: "Дополнительно" },
];
