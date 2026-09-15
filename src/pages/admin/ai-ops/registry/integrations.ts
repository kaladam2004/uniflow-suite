import { Landmark, GraduationCap, Banknote, FileSpreadsheet, Table2 } from "lucide-react";
import type { IntegrationConnectorConfig } from "./types";

/** External-system connectors. All ДЕМО for now — no real credentials are
 *  wired to any of these; "Синхронизатсия" simulates a sync so the UI/UX
 *  can be demonstrated before the real OAuth/API integration is built. */
export const INTEGRATION_CONNECTORS: IntegrationConnectorConfig[] = [
  {
    key: "edonish", label: "E-Donish",
    desc: "Мубодилаи маълумоти таҳсилот бо низоми давлатии E-Donish",
    icon: GraduationCap, color: "hsl(217 91% 60%)", category: "gov",
    syncKindLabel: "сабтҳои донишҷӯён",
  },
  {
    key: "ekhonish", label: "E-Khonish",
    desc: "Мубодилаи маълумот бо низоми давлатии E-Khonish",
    icon: Landmark, color: "hsl(258 90% 66%)", category: "gov",
    syncKindLabel: "сабтҳои расмӣ",
  },
  {
    key: "banks", label: "Бонкҳо",
    desc: "Санҷиши пардохти шартнома ва стипендия тавассути системаҳои бонкӣ",
    icon: Banknote, color: "hsl(160 84% 39%)", category: "bank",
    syncKindLabel: "пардохтҳо",
  },
  {
    key: "ms_office", label: "Microsoft Office",
    desc: "Содирот/воридоти ҳисобот ба Excel ва синхронизатсия бо OneDrive",
    icon: FileSpreadsheet, color: "hsl(25 95% 53%)", category: "office",
    syncKindLabel: "ҳисоботҳо",
  },
  {
    key: "google_sheets", label: "Google Sheets",
    desc: "Синхронизатсияи автоматии ҷадвалҳо (рейтинг, ҳозиршавӣ, натиҷаҳо)",
    icon: Table2, color: "hsl(142 71% 45%)", category: "office",
    syncKindLabel: "ҷадвалҳо",
  },
];
