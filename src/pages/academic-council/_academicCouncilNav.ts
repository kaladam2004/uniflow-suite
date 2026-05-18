import {
  LayoutDashboard, BookOpen, ClipboardList, FileText, Award,
  CalendarDays, Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const ACADEMIC_COUNCIL_NAV: SmartSidebarItem[] = [
  { to: "/academic-council", label: "Шӯрои илмӣ", labelRu: "Учёный совет", icon: LayoutDashboard, end: true },
  { to: "/academic-council/curriculum", label: "Нақшаҳои таълимӣ", labelRu: "Учебные планы", icon: ClipboardList },
  { to: "/academic-council/syllabi", label: "Силлабусҳо", labelRu: "Силлабусы", icon: FileText },
  { to: "/academic-council/subjects", label: "Фанҳо", labelRu: "Дисциплины", icon: BookOpen },
  { to: "/academic-council/results", label: "Натиҷаҳои донишгоҳ", labelRu: "Результаты вуза", icon: Award },
  { to: "/academic-council/calendar", label: "Тақвими таълим", labelRu: "Учебный календарь", icon: CalendarDays },
  { to: "/academic-council/exams", label: "Тасдиқи имтиҳонҳо", labelRu: "Утверждение экзаменов", icon: Award },
  { to: "/academic-council/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/academic-council/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
  { to: "/academic-council/profile", label: "Профил", labelRu: "Профиль", icon: User },
];
