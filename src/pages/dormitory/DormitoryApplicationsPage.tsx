import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { FileCheck, Clock } from "lucide-react";

export default function DormitoryApplicationsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Хобгоҳ · Дархостҳо",
        title: "Дархостҳои иқомат",
        subtitle: "Дархостҳои интизорӣ ва тасдиқшуда барои хобгоҳ",
      }}
      sections={[
        {
          title: "Гардиш",
          number: "01",
          bullets: [
            "Дархости донишҷӯ → санҷиши авлавият",
            "Аввалият: дурдаст / ятим / GPA баланд",
            "Тасдиқ ё рад → огоҳнома",
            "Тақсим ба ҳуҷраи мушаххас",
          ],
        },
        {
          title: "Рӯйхати интизорӣ",
          number: "02",
          bullets: [
            "Тартиб аз рӯи бал",
            "Намоиши ҷой холӣ шудан",
            "Огоҳнома худкор ҳангоми ҷой холӣ",
          ],
        },
      ]}
    />
  );
}
