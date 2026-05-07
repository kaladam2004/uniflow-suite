import {
  LayoutDashboard, BookOpen, ClipboardList, FileText, Award,
  CalendarDays, Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const ACADEMIC_COUNCIL_NAV: SmartSidebarItem[] = [
  { to: "/academic-council", label: "Шӯрои илмӣ", icon: LayoutDashboard, end: true },
  { to: "/academic-council/curriculum", label: "Нақшаҳои таълимӣ", icon: ClipboardList },
  { to: "/academic-council/syllabi", label: "Силлабусҳо", icon: FileText },
  { to: "/academic-council/subjects", label: "Фанҳо", icon: BookOpen },
  { to: "/academic-council/results", label: "Натиҷаҳои донишгоҳ", icon: Award },
  { to: "/academic-council/calendar", label: "Тақвими таълим", icon: CalendarDays },
  { to: "/academic-council/exams", label: "Тасдиқи имтиҳонҳо", icon: Award },
  { to: "/academic-council/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/academic-council/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/academic-council/profile", label: "Профил", icon: User },
];
