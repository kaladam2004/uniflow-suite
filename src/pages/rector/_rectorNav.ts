import {
  LayoutDashboard,
  Building2,
  TrendingUp,
  Users,
  ScrollText,
  ClipboardList,
  CalendarDays,
  Award,
  Megaphone,
  FileText,
  BarChart3,
  Briefcase,
  ShieldCheck,
  Settings,
  Receipt,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const RECTOR_NAV: SmartSidebarItem[] = [
  { to: "/rector", label: "Панели иҷроия", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/rector/faculties",         label: "Факултетҳо",          icon: Building2,    group: "Назорат" },
  { to: "/rector/performance",       label: "Гузоришҳо ва экспорт",  icon: BarChart3,   group: "Назорат" },

  { to: "/rector/staff",             label: "Кадрҳо",              icon: Users,        group: "Назорат" },
  { to: "/rector/results",           label: "Протоколи натиҷаҳо", icon: ClipboardList, group: "Назорат" },
  { to: "/rector/orders",            label: "Фармонҳо",            icon: ScrollText,   group: "Назорат" },
  { to: "/rector/contracts",         label: "Шартномаҳо",          icon: Receipt,      group: "Назорат" },

  { to: "/rector/curriculum",        label: "Нақшаҳои таълимӣ",   icon: ClipboardList, group: "Академӣ" },
  { to: "/rector/calendar",          label: "Тақвими таълимӣ",    icon: CalendarDays,  group: "Академӣ" },
  { to: "/rector/exams",             label: "Имтиҳонҳо",           icon: Award,         group: "Академӣ" },
  { to: "/rector/rating-periods",    label: "Давраҳои баҳогузорӣ", icon: Briefcase,     group: "Академӣ" },
  { to: "/rector/transcript",        label: "Транскриптҳо",        icon: FileText,      group: "Академӣ" },



  { to: "/rector/announcements",     label: "Эълонҳо",             icon: Megaphone,    group: "Иловагӣ" },
  { to: "/rector/settings",          label: "Танзимот ва гузоришҳо",icon: Settings,     group: "Иловагӣ" },
];
