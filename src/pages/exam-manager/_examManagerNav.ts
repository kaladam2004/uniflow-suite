import {
  LayoutDashboard, GanttChartSquare, CalendarDays, Award, ClipboardList,
  Users, Presentation, Megaphone, Bell, ShieldCheck, RotateCcw, Archive,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const EXAM_MANAGER_NAV: SmartSidebarItem[] = [
  { to: "/exam-manager", label: "Панели имтиҳонот", labelRu: "Панель экзаменов", icon: LayoutDashboard, end: true },
  { to: "/exam-manager/sessions", label: "Сесияҳои имтиҳон", labelRu: "Экзаменационные сессии", icon: GanttChartSquare },
  { to: "/exam-manager/schedule", label: "Ҷадвали имтиҳонҳо", labelRu: "Расписание экзаменов", icon: CalendarDays },
  { to: "/exam-manager/eligibility", label: "Иҷозати имтиҳон", labelRu: "Допуск к экзамену", icon: ShieldCheck },
  { to: "/exam-manager/results", label: "Натиҷаҳо", labelRu: "Результаты", icon: Award },
  { to: "/exam-manager/retakes", label: "Такрорӣ ва комиссия", labelRu: "Пересдачи и комиссия", icon: RotateCcw },
  { to: "/exam-manager/proctors", label: "Назоратчиён", labelRu: "Наблюдатели", icon: Users },
  { to: "/exam-manager/halls", label: "Толорҳо", labelRu: "Залы", icon: Presentation },
  { to: "/exam-manager/reports", label: "Гузоришҳо", labelRu: "Отчёты", icon: ClipboardList },
  { to: "/exam-manager/archive", label: "Бойгонӣ", labelRu: "Архив", icon: Archive },
  { to: "/exam-manager/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/exam-manager/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
];
