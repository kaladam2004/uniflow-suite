import {
  LayoutDashboard,
  Users,
  Briefcase,
  ScrollText,
  BookOpen,
  ClipboardList,
  Award,
  TrendingUp,
  CalendarDays,
  FileText,
  Megaphone,
  Sparkles,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const HOD_NAV: SmartSidebarItem[] = [
  { to: "/head-of-department", label: "Панели кафедра", icon: LayoutDashboard, end: true },
  { to: "/hod/teachers", label: "Омӯзгорон", icon: Users },
  { to: "/hod/loads", label: "Юкламаҳо", icon: Briefcase },
  { to: "/hod/syllabi", label: "Силлабусҳо", icon: ScrollText },
  { to: "/hod/subjects", label: "Фанҳои кафедра", icon: BookOpen },
  { to: "/hod/curriculum", label: "Нақшаи таълимӣ", icon: ClipboardList },
  { to: "/hod/performance", label: "Натиҷаҳои омӯзгорон", icon: TrendingUp },
  { to: "/hod/exams", label: "Имтиҳонҳо", icon: Award },
  { to: "/hod/schedule", label: "Ҷадвали кафедра", icon: CalendarDays },
  { to: "/hod/reports", label: "Гузоришҳо", icon: FileText },
  { to: "/hod/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/hod/ai-assistant", label: "AI Yordamchi", icon: Sparkles },
];
