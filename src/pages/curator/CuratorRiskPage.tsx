import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { TrendingUp, AlertTriangle, FileText } from "lucide-react";

export default function CuratorRiskPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Куратор · Хавфҳо",
        title: "Аналитикаи хатарҳои гурӯҳ",
        subtitle: "Донишҷӯёне, ки эҳтимоли ихроҷ ё қафомонии онҳо баланд аст",
        actions: [{ to: "/curator/nb", label: "НБ-ҳо", icon: AlertTriangle }],
      }}
      sections={[
        {
          title: "Омилҳои хатар",
          number: "01",
          bullets: [
            "GPA семестрӣ < 50",
            "Иштирок < 70%",
            "Қарзи шартнома > 1 моҳ",
            "≥ 2 имтиҳони афтода",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Эҷоди огоҳнома",
            "Огоҳ кардани декан",
            "Тайёр кардани PDF — ҳисоботи гурӯҳ",
          ],
        },
      ]}
    />
  );
}
