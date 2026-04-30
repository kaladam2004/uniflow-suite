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
  Sparkles,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const DEAN_NAV: SmartSidebarItem[] = [
  { to: "/dean", label: "Панели декан", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/dean/departments", label: "Кафедраҳо", icon: Building2, group: "Сохтор" },
  { to: "/dean/groups", label: "Гурӯҳҳо", icon: Users2, group: "Сохтор" },
  { to: "/dean/students", label: "Донишҷӯён", icon: GraduationCap, group: "Сохтор" },
  { to: "/dean/teachers", label: "Кадрҳои факултет", icon: BookOpen, group: "Сохтор" },

  { to: "/dean/schedule", label: "Ҷадвали дарсӣ", icon: CalendarDays, group: "Таълим" },
  { to: "/dean/curriculum", label: "Нақшаи таълимӣ", icon: ClipboardList, group: "Таълим" },
  { to: "/dean/calendar", label: "Тақвими таълим", icon: CalendarDays, group: "Таълим" },
  { to: "/dean/exams", label: "Имтиҳоноти факултет", icon: Award, group: "Таълим" },

  { to: "/dean/performance", label: "Натиҷаҳо ва GPA", icon: TrendingUp, group: "Назорат" },
  { to: "/dean/approvals", label: "Тасдиқҳо", icon: ClipboardCheck, group: "Назорат" },
  { to: "/dean/blocked", label: "Блокшудагон", icon: ShieldAlert, group: "Назорат" },

  { to: "/dean/contracts", label: "Шартномаҳо", icon: Receipt, group: "Ҳуҷҷатҳо" },
  { to: "/dean/orders", label: "Фармонҳои факултет", icon: ScrollText, group: "Ҳуҷҷатҳо" },
  { to: "/dean/reports", label: "Гузоришҳо", icon: FileText, group: "Ҳуҷҷатҳо" },
  { to: "/dean/announcements", label: "Эълонҳо", icon: Megaphone, group: "Ҳуҷҷатҳо" },
  { to: "/dean/ai-assistant", label: "AI Ёрдамчӣ", icon: Sparkles, group: "Ҳуҷҷатҳо" },
];
