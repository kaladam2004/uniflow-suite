import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { ClipboardCheck, AlertTriangle } from "lucide-react";

export default function CuratorAttendancePage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Куратор · Иштирок",
        title: "Иштироки гурӯҳ",
        subtitle: "Назорати ҳузур ва ғоибии донишҷӯёни гурӯҳ",
        actions: [{ to: "/curator/nb", label: "НБ-ҳои хатарнок", icon: AlertTriangle }],
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Дидани иштирок аз рӯи рӯз / ҳафта / семестр",
            "Тақсим аз рӯи фан ва омӯзгор",
            "Намоиши донишҷӯёни ғоиб (НБ)",
            "Боргузории сабаб ва ҳуҷҷати тасдиқкунанда",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Тасдиқи сабаби ғоибӣ",
            "Огоҳнома ба волидайн (худкор)",
            "Содироти журнали иштирок ба PDF",
          ],
        },
      ]}
    />
  );
}
