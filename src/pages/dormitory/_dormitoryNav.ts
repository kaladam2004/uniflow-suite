import {
  LayoutDashboard, Home, BedDouble, Users, FileCheck, Receipt,
  Megaphone, Bell, User, Clock,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const DORMITORY_NAV: SmartSidebarItem[] = [
  { to: "/dormitory-manager", label: "Панели хобгоҳ", labelRu: "Панель общежития", icon: LayoutDashboard, end: true },
  { to: "/dormitory-manager/buildings", label: "Биноҳо", labelRu: "Корпуса", icon: Home },
  { to: "/dormitory-manager/rooms", label: "Ҳуҷраҳо", labelRu: "Комнаты", icon: BedDouble },
  { to: "/dormitory-manager/residents", label: "Сокинон", labelRu: "Жители", icon: Users },
  { to: "/dormitory-manager/applications", label: "Дархостҳо", labelRu: "Заявки", icon: FileCheck },
  { to: "/dormitory-manager/waiting-list", label: "Рӯйхати интизорӣ", labelRu: "Список ожидания", icon: Clock },
  { to: "/dormitory-manager/payments", label: "Пардохтҳо", labelRu: "Платежи", icon: Receipt },
  { to: "/dormitory-manager/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone },
  { to: "/dormitory-manager/notifications", label: "Огоҳиҳо", labelRu: "Уведомления", icon: Bell },
  { to: "/dormitory-manager/profile", label: "Профил", labelRu: "Профиль", icon: User },
];
