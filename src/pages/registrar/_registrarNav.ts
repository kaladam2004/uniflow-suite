import {
  LayoutDashboard, Users, ClipboardList, Archive, UserPlus,
  ScrollText, FileCheck, Building2, Megaphone, Bell, User, GraduationCap,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const REGISTRAR_NAV: SmartSidebarItem[] = [
  { to: "/registrar", label: "Панели асосӣ", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/registrar/admission", label: "Қабули донишҷӯ", icon: UserPlus, group: "Донишҷӯён" },
  { to: "/registrar/students", label: "Рӯйхати донишҷӯён", icon: Users, group: "Донишҷӯён" },
  { to: "/registrar/groups", label: "Гурӯҳҳо", icon: GraduationCap, group: "Донишҷӯён" },

  { to: "/registrar/orders", label: "Фармонҳо", icon: ClipboardList, group: "Ҳуҷҷатҳо" },
  { to: "/registrar/transcripts", label: "Транскриптҳо", icon: ScrollText, group: "Ҳуҷҷатҳо" },
  { to: "/registrar/contracts", label: "Шартномаҳо", icon: FileCheck, group: "Ҳуҷҷатҳо" },
  { to: "/registrar/archives", label: "Бойгонӣ", icon: Archive, group: "Ҳуҷҷатҳо" },

  { to: "/registrar/faculties", label: "Факултетҳо", icon: Building2, group: "Сохтор" },

  { to: "/registrar/announcements", label: "Эълонҳо", icon: Megaphone, group: "Иртибот" },
  { to: "/registrar/notifications", label: "Огоҳиҳо", icon: Bell, group: "Иртибот" },
  { to: "/registrar/profile", label: "Профил", icon: User, group: "Иртибот" },
];
