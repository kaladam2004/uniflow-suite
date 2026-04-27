import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { TrendingUp, AlertTriangle } from "lucide-react";

export default function ParentAttendancePage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Волидайн · Иштирок",
        title: "Иштироки фарзанд",
        subtitle: "Дидани ҳузур ва ғоибии фарзанд дар дарсҳо",
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Иштирок аз рӯи рӯз ва фан",
            "Шумораи соатҳои ғоибӣ (НБ)",
            "Сабаби ғоибӣ (агар сабт шуда бошад)",
            "Огоҳиҳои куратор",
          ],
        },
        {
          title: "Ҳушдор",
          number: "02",
          bullets: [
            "≥ 20 соат НБ — огоҳии 1",
            "≥ 36 соат — огоҳии расмӣ ба волидайн",
            "≥ 54 соат — таклиф ба ихроҷ",
          ],
        },
      ]}
    />
  );
}
