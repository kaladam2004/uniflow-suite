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
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const DEAN_NAV: SmartSidebarItem[] = [
  { to: "/dean", label: "Панели декан", icon: LayoutDashboard, end: true },
  { to: "/dean/departments", label: "Кафедраҳо", icon: Building2 },
  { to: "/dean/groups", label: "Гурӯҳҳо", icon: Users2 },
  { to: "/dean/students", label: "Донишҷӯён", icon: GraduationCap },
  { to: "/dean/teachers", label: "Кадрҳои факултет", icon: BookOpen },
  { to: "/dean/curriculum", label: "Нақшаи таълимӣ", icon: ClipboardList },
  { to: "/dean/performance", label: "Натиҷаҳо ва GPA", icon: TrendingUp },
  { to: "/dean/exams", label: "Имтиҳоноти факултет", icon: Award },
  { to: "/dean/approvals", label: "Тасдиқҳо", icon: ClipboardCheck },
  { to: "/dean/contracts", label: "Шартномаҳо", icon: Receipt },
  { to: "/dean/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/dean/calendar", label: "Тақвими таълим", icon: CalendarDays },
  { to: "/dean/reports", label: "Гузоришҳо", icon: FileText },
  { to: "/dean/orders", label: "Фармонҳои факултет", icon: ScrollText },
];
