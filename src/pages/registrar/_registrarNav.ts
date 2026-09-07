import {
  LayoutDashboard, Users, ClipboardList, Archive, UserPlus,
  ScrollText, FileCheck, Building2, Megaphone, Bell, GraduationCap,
  CalendarDays,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const REGISTRAR_NAV: SmartSidebarItem[] = [
  { to: "/registrar", label: "Панели асосӣ", labelRu: "Главная панель", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/registrar/applicants", label: "Довталабон", labelRu: "Абитуриенты", icon: ClipboardList, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/registrar/admission", label: "Қабули донишҷӯ", labelRu: "Приём студентов", icon: UserPlus, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/registrar/students", label: "Рӯйхати донишҷӯён", labelRu: "Список студентов", icon: Users, group: "Донишҷӯён", groupRu: "Студенты" },
  { to: "/registrar/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: GraduationCap, group: "Донишҷӯён", groupRu: "Студенты" },

  { to: "/registrar/schedule", label: "Ҷадвали дарсӣ", labelRu: "Расписание", icon: CalendarDays, group: "Таълим", groupRu: "Учёба" },
  { to: "/registrar/curriculum", label: "Нақшаи таълимӣ", labelRu: "Учебный план", icon: ClipboardList, group: "Таълим", groupRu: "Учёба" },
  { to: "/registrar/orders", label: "Фармонҳо", labelRu: "Приказы", icon: ClipboardList, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/registrar/transcripts", label: "Транскриптҳо", labelRu: "Транскрипты", icon: ScrollText, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/registrar/contracts", label: "Шартномаҳо", labelRu: "Договоры", icon: FileCheck, group: "Ҳуҷҷатҳо", groupRu: "Документы" },
  { to: "/registrar/archives", label: "Бойгонӣ", labelRu: "Архив", icon: Archive, group: "Ҳуҷҷатҳо", groupRu: "Документы" },

  { to: "/registrar/faculties", label: "Факултетҳо", labelRu: "Факультеты", icon: Building2, group: "Сохтор", groupRu: "Структура" },

  { to: "/registrar/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone, group: "Иртибот", groupRu: "Связь" },
  { to: "/registrar/notifications", label: "Огоҳиномаҳо", labelRu: "Уведомления", icon: Bell, group: "Иртибот", groupRu: "Связь" },
];
