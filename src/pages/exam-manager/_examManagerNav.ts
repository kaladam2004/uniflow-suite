import {
  LayoutDashboard, GanttChartSquare, CalendarDays, Award, ClipboardList,
  Users, Presentation, Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const EXAM_MANAGER_NAV: SmartSidebarItem[] = [
  { to: "/exam-manager", label: "Панели имтиҳонот", icon: LayoutDashboard, end: true },
  { to: "/exam-manager/sessions", label: "Сесияҳои имтиҳон", icon: GanttChartSquare },
  { to: "/exam-manager/schedule", label: "Ҷадвали имтиҳонҳо", icon: CalendarDays },
  { to: "/exam-manager/results", label: "Натиҷаҳо", icon: Award },
  { to: "/exam-manager/proctors", label: "Назоратчиён", icon: Users },
  { to: "/exam-manager/halls", label: "Толорҳо", icon: Presentation },
  { to: "/exam-manager/reports", label: "Гузоришҳо", icon: ClipboardList },
  { to: "/exam-manager/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/exam-manager/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/exam-manager/profile", label: "Профил", icon: User },
];
