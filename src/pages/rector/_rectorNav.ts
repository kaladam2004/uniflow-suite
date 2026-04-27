import {
  LayoutDashboard,
  Building2,
  TrendingUp,
  Users,
  ScrollText,
  GraduationCap,
  ClipboardList,
  CalendarDays,
  Award,
  Megaphone,
  FileText,
  BarChart3,
  Briefcase,
  ShieldCheck,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const RECTOR_NAV: SmartSidebarItem[] = [
  { to: "/rector", label: "Панели иҷроия", icon: LayoutDashboard, end: true },
  { to: "/rector/faculties", label: "Факултетҳо", icon: Building2 },
  { to: "/rector/performance", label: "Натиҷаҳои таҳсил", icon: TrendingUp },
  { to: "/rector/staff", label: "Кадрҳо", icon: Users },
  { to: "/rector/orders", label: "Фармонҳо", icon: ScrollText },
  { to: "/rector/strategic-reports", label: "Гузоришҳои стратегӣ", icon: BarChart3 },
  { to: "/admin/faculties", label: "Сохтори факултетҳо", icon: GraduationCap },
  { to: "/admin/curriculum", label: "Нақшаҳои таълимӣ", icon: ClipboardList },
  { to: "/admin/calendar", label: "Тақвими таълимӣ", icon: CalendarDays },
  { to: "/exams", label: "Имтиҳонҳо", icon: Award },
  { to: "/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/transcript", label: "Транскриптҳо", icon: FileText },
  { to: "/admin/audit-logs", label: "Audit logs", icon: ShieldCheck },
  { to: "/rating-periods", label: "Давраҳои баҳогузорӣ", icon: Briefcase },
];
