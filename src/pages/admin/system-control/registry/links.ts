import {
  Database, Sparkles, ShieldAlert, KeyRound, Megaphone,
  Calendar, ClipboardCheck, CreditCard, UserPlus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface QuickLink {
  key: string;
  label: string;
  desc: string;
  href: string;
  icon: LucideIcon;
  color: string;
}

export const QUICK_LINKS: QuickLink[] = [
  { key: "data-exchange", label: "Маркази мубодилаи маълумот", desc: "Содирот, воридот, нусхаи эҳтиётӣ", href: "/super-admin/import-export", icon: Database, color: "hsl(217 91% 60%)" },
  { key: "ai-ops", label: "Маркази амалиёти AI", desc: "Провайдерҳо, prompt-ҳо, иҷозатҳо, мониторинг", href: "/super-admin/ai-settings", icon: Sparkles, color: "hsl(258 90% 66%)" },
  { key: "security", label: "Маркази амният", desc: "Воридшавӣ, рӯйдодҳо, ҷаласаҳо, дастгоҳҳо", href: "/super-admin/audit-logs", icon: ShieldAlert, color: "hsl(347 89% 61%)" },
  { key: "roles", label: "Нақшҳо ва иҷозатҳо", desc: "Матритсаи иҷозатҳо аз рӯи нақш", href: "/super-admin/roles", icon: KeyRound, color: "hsl(160 84% 39%)" },
  { key: "announcements", label: "Эъломияҳо", desc: "Хабарҳои умумӣ ба корбарон", href: "/super-admin/announcements", icon: Megaphone, color: "hsl(330 81% 60%)" },
  { key: "calendar", label: "Тақвими академӣ", desc: "Солҳо, семестрҳо, R1/R2/имтиҳон", href: "/super-admin/calendar", icon: Calendar, color: "hsl(38 92% 50%)" },
  { key: "rating-periods", label: "Давраҳои рейтинг", desc: "Фаъол/бастани R1/R2", href: "/super-admin/rating-periods", icon: ClipboardCheck, color: "hsl(187 85% 45%)" },
  { key: "contracts", label: "Шартномаҳои таҳсил", desc: "Молия ва пардохт", href: "/super-admin/contracts", icon: CreditCard, color: "hsl(160 84% 39%)" },
  { key: "admission", label: "Бақайдгирии довталабон", desc: "Қабули донишҷӯёни нав", href: "/registrar/admission", icon: UserPlus, color: "hsl(199 89% 48%)" },
];

export function findLink(key: string): QuickLink | undefined {
  return QUICK_LINKS.find(l => l.key === key);
}
