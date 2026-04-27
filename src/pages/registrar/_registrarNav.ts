import {
  LayoutDashboard, Users, ClipboardList, Archive, FileText, GraduationCap,
  ScrollText, FileCheck, Building2, Megaphone, Bell, User,
} from "lucide-react";
import type { SmartSidebarItem } from "@/components/smart";

export const REGISTRAR_NAV: SmartSidebarItem[] = [
  { to: "/registrar", label: "Дафтари сабт", icon: LayoutDashboard, end: true },
  { to: "/registrar/students", label: "Донишҷӯён", icon: Users },
  { to: "/registrar/orders", label: "Фармонҳо", icon: ClipboardList },
  { to: "/registrar/archives", label: "Бойгонӣ", icon: Archive },
  { to: "/registrar/transcripts", label: "Транскриптҳо", icon: ScrollText },
  { to: "/registrar/contracts", label: "Шартномаҳо", icon: FileCheck },
  { to: "/registrar/groups", label: "Гурӯҳҳо", icon: GraduationCap },
  { to: "/registrar/faculties", label: "Факултетҳо", icon: Building2 },
  { to: "/registrar/announcements", label: "Эълонҳо", icon: Megaphone },
  { to: "/registrar/notifications", label: "Огоҳиҳо", icon: Bell },
  { to: "/registrar/profile", label: "Профил", icon: User },
];
