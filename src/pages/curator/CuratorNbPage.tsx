import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { AlertTriangle, Bell } from "lucide-react";

export default function CuratorNbPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Куратор · НБ",
        title: "НБ — ғоибии бесабаб",
        subtitle: "Донишҷӯёне, ки сатҳи ғоибии онҳо аз меъёр зиёд аст",
        actions: [{ to: "/curator/risk", label: "Хавфҳо", icon: AlertTriangle }],
      }}
      sections={[
        {
          title: "Меъёрҳо",
          number: "01",
          bullets: [
            "≥ 20 соат НБ — огоҳии 1",
            "≥ 36 соат НБ — огоҳии 2 + волидайн",
            "≥ 54 соат — таклиф ба ихроҷ",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Сабт кардани сабаб",
            "Фиристодани огоҳнома ба волидайн",
            "Тайёр кардани таклифи декан",
          ],
        },
      ]}
    />
  );
}
