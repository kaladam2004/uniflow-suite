import {
  GraduationCap, Users, Star, CreditCard, Home, BookOpen,
  Briefcase, FileText, ShieldCheck, Sparkles, Megaphone,
  Settings, ShieldAlert, Boxes,
} from "lucide-react";
import type { DomainConfig, DomainKey } from "./types";

export const BLUE    = "hsl(217 91% 60%)";
export const AMBER    = "hsl(38 92% 50%)";
export const EMERALD  = "hsl(160 84% 39%)";
export const VIOLET   = "hsl(258 90% 66%)";
export const ROSE     = "hsl(347 89% 61%)";
export const CYAN     = "hsl(187 85% 45%)";
export const ORANGE   = "hsl(25 95% 53%)";
export const TEAL     = "hsl(173 80% 40%)";
export const PINK     = "hsl(330 81% 60%)";
export const SLATE    = "hsl(215 20% 55%)";
export const INDIGO   = "hsl(243 75% 59%)";
export const LIME     = "hsl(84 70% 45%)";
export const FUCHSIA  = "hsl(292 84% 61%)";
export const SKY      = "hsl(199 89% 48%)";

export const DOMAINS: DomainConfig[] = [
  { key: "people",     label: "Донишҷӯён ва довталабон",  icon: Users,         color: BLUE    },
  { key: "academic",   label: "Сохтори таълимӣ",           icon: GraduationCap, color: SKY     },
  { key: "curriculum", label: "Барномаи таълимӣ",          icon: FileText,      color: INDIGO  },
  { key: "grading",    label: "Баҳо, давомот ва имтиҳон",  icon: Star,          color: AMBER   },
  { key: "finance",    label: "Молия",                     icon: CreditCard,    color: EMERALD },
  { key: "dormitory",  label: "Хобгоҳ",                     icon: Home,          color: VIOLET  },
  { key: "library",    label: "Китобхона",                  icon: BookOpen,      color: CYAN    },
  { key: "hr",         label: "Кадрҳо (Муаллимон ва Кормандон)", icon: Briefcase, color: ORANGE },
  { key: "assets",     label: "Дороиҳо ва инвентар",        icon: Boxes,         color: TEAL    },
  { key: "comms",      label: "Хабару рӯйдодҳо",            icon: Megaphone,     color: PINK    },
  { key: "identity",   label: "Корбарон ва нақшҳо",         icon: ShieldCheck,   color: LIME    },
  { key: "ai",         label: "AI ва чат",                  icon: Sparkles,      color: FUCHSIA },
  { key: "security",   label: "Аудит ва амният",            icon: ShieldAlert,   color: ROSE    },
  { key: "system",     label: "Система",                    icon: Settings,      color: SLATE   },
];

export function domainOf(key: DomainKey): DomainConfig {
  return DOMAINS.find(d => d.key === key)!;
}
